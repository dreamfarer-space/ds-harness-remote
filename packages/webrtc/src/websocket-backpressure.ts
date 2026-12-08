export const RELAY_BACKPRESSURE_LIMIT_BYTES = 512 * 1024
export const RELAY_PACE_SOFT_WATER_BYTES = 256 * 1024

export interface RelayBackpressureSocket {
  readonly readyState: number
  readonly bufferedAmount?: number
}

export interface PaceRelayFrameOptions {
  softWaterBytes?: number
  highWaterBytes?: number
  pollMs?: number
  maxStallMs?: number
  maxWaitMs?: number
}

/**
 * Pace large Relay frames ahead of the 512 KiB hard backpressure cliff so
 * multi-frame responses drain smoothly instead of tripping waitForRelayCapacity.
 */
export async function paceRelayFrame(
  socket: RelayBackpressureSocket,
  frameBytes: number,
  options: PaceRelayFrameOptions = {},
): Promise<void> {
  if (socket.readyState !== 1) throw new Error('Relay transport closed')
  const softWaterBytes = options.softWaterBytes ?? RELAY_PACE_SOFT_WATER_BYTES
  const highWaterBytes = options.highWaterBytes ?? RELAY_BACKPRESSURE_LIMIT_BYTES
  const pollMs = options.pollMs ?? 10
  const maxStallMs = options.maxStallMs ?? 250
  const maxWaitMs = options.maxWaitMs ?? 10_000
  const estimatedWireBytes = Math.ceil((Math.max(0, frameBytes) * 4) / 3)

  let buffered = socket.bufferedAmount ?? 0
  if (buffered + estimatedWireBytes <= softWaterBytes || buffered > highWaterBytes) {
    return
  }

  const started = Date.now()
  let lastProgressAt = started
  let lowestBuffered = buffered

  while (buffered + estimatedWireBytes > softWaterBytes && buffered <= highWaterBytes) {
    if (socket.readyState !== 1) throw new Error('Relay transport closed')
    const now = Date.now()
    if (now - started >= maxWaitMs || now - lastProgressAt >= maxStallMs) {
      break
    }
    await new Promise<void>(resolve => setTimeout(resolve, pollMs))
    if (socket.readyState !== 1) throw new Error('Relay transport closed')
    buffered = socket.bufferedAmount ?? 0
    if (buffered < lowestBuffered) {
      lowestBuffered = buffered
      lastProgressAt = Date.now()
    }
  }
}

/** Bound Relay buffering without changing the encrypted frame order. Call from serialized data sends. */
export async function waitForRelayCapacity(socket: RelayBackpressureSocket): Promise<void> {
  const started = Date.now()
  while ((socket.bufferedAmount ?? 0) > RELAY_BACKPRESSURE_LIMIT_BYTES) {
    if (socket.readyState !== 1 || Date.now() - started > 10_000) throw new Error('Relay consumer is too slow or disconnected')
    await new Promise<void>(resolve => setTimeout(resolve, 10))
  }
  if (socket.readyState !== 1) throw new Error('Relay transport closed')
}

/** Pace negotiated large messages on Relay while retaining the existing socket backpressure. */
export async function* paceRelayFragments(
  frames: readonly Uint8Array[],
  isRelay: () => boolean,
): AsyncGenerator<Uint8Array> {
  const bytesPerMs = (1024 * 1024) / 1000
  for (let index = 0; index < frames.length; index += 1) {
    const frame = frames[index]!
    const started = performance.now()
    yield frame
    if (index + 1 < frames.length && isRelay()) {
      const delay = frame.byteLength / bytesPerMs - (performance.now() - started)
      if (delay > 0) await new Promise<void>(resolve => setTimeout(resolve, Math.ceil(delay)))
    }
  }
}
