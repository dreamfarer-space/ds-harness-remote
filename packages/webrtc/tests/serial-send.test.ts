import { describe, expect, it, vi } from 'vitest'
import { SerialSend } from '../src/serial-send.js'
import {
  paceRelayFragments,
  paceRelayFrame,
  RELAY_BACKPRESSURE_LIMIT_BYTES,
  waitForRelayCapacity,
} from '../src/websocket-backpressure.js'

describe('Relay backpressure and ordered encrypted sending', () => {
  it('serializes concurrent sends and bounds pending bytes', async () => {
    const queue = new SerialSend(); const seen: number[] = []
    let release!: () => void
    const gate = new Promise<void>(resolve => { release = resolve })
    const first = queue.run(5 * 1024 * 1024, async () => { seen.push(1); await gate; seen.push(2) })
    const second = queue.run(1, async () => { seen.push(3) })
    await expect(queue.run(4 * 1024 * 1024, async () => {})).rejects.toThrow(/limit/)
    await Promise.resolve(); expect(seen).toEqual([1])
    release(); await Promise.all([first, second]); expect(seen).toEqual([1, 2, 3])
  })
  it('paces large Relay fragments without delaying a direct leg', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] })
    try {
      const frame = new Uint8Array(48 * 1024)
      let relay = true
      const frames = paceRelayFragments([frame, frame, frame], () => relay)
      await expect(frames.next()).resolves.toEqual({ done: false, value: frame })
      let delivered = false
      const second = frames.next().then(result => { delivered = true; return result })
      await vi.advanceTimersByTimeAsync(40)
      expect(delivered).toBe(false)
      await vi.advanceTimersByTimeAsync(7)
      await expect(second).resolves.toEqual({ done: false, value: frame })
      relay = false
      await expect(frames.next()).resolves.toEqual({ done: false, value: frame })
      await expect(frames.next()).resolves.toMatchObject({ done: true })
    } finally {
      vi.useRealTimers()
    }
  })

  it('paces large Relay frames ahead of waitForRelayCapacity on a draining socket and fails closed on disconnect', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] })
    try {
      const socket = { readyState: 1, bufferedAmount: 0 }
      let peakBuffered = 0
      const frameBytes = 48 * 1024
      const wireBytes = Math.ceil((frameBytes * 4) / 3)

      // Simulate a Relay socket draining 16 KiB every 10ms while 12 large frames are sent.
      const drain = setInterval(() => {
        socket.bufferedAmount = Math.max(0, socket.bufferedAmount - 16 * 1024)
      }, 10)
      try {
        const sending = (async () => {
          for (let index = 0; index < 12; index += 1) {
            await paceRelayFrame(socket, frameBytes)
            expect(socket.bufferedAmount).toBeLessThanOrEqual(RELAY_BACKPRESSURE_LIMIT_BYTES)
            await waitForRelayCapacity(socket)
            socket.bufferedAmount += wireBytes
            peakBuffered = Math.max(peakBuffered, socket.bufferedAmount)
          }
        })()
        await vi.advanceTimersByTimeAsync(2_000)
        await sending
        expect(peakBuffered).toBeLessThanOrEqual(RELAY_BACKPRESSURE_LIMIT_BYTES)
      } finally {
        clearInterval(drain)
      }

      // Bounded stall fallback: non-draining buffer below 512 KiB releases after maxStallMs.
      socket.bufferedAmount = 300 * 1024
      const stalled = paceRelayFrame(socket, frameBytes, { maxStallMs: 30, pollMs: 10 })
      await vi.advanceTimersByTimeAsync(40)
      await stalled

      // Closed socket fails closed immediately.
      socket.readyState = 3
      await expect(paceRelayFrame(socket, frameBytes)).rejects.toThrow(/closed/)
    } finally {
      vi.useRealTimers()
    }
  })

  it('waits for Relay capacity and fails closed on disconnect', async () => {
    const socket = { readyState: 1, bufferedAmount: 600_000 }
    const pending = waitForRelayCapacity(socket)
    socket.bufferedAmount = 0; await pending
    socket.readyState = 3
    await expect(waitForRelayCapacity(socket)).rejects.toThrow(/closed/)
  })
})
