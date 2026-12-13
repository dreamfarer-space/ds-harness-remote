import { describe, expect, it } from 'vitest'
import { runScenarios } from '../../../scripts/test-scenarios.mjs'
import {
  MAX_RELAY_FRAME_BYTES,
  createControlFrame,
  createRelayDataFrame,
  createRpcRequest,
  decodeControlFrame,
  decodeMessage,
  decodeRelayDataFrame,
  encodeRelayDataFrame,
  parseWireJson,
} from '../src/index.js'

describe('wire JSON decoding', () => {
  it('rejects duplicate decoded keys in Remote messages', async () => {
    const remote = JSON.stringify(createRpcRequest('harness.transport.describe', {}))
    await runScenarios([
      { name: 'Remote method', run: () => expect(() => decodeMessage(remote.replace('"method":', '"method":"other","method":'))).toThrow('Invalid wire JSON.') },
      { name: 'nested Remote key', run: () => expect(() => decodeMessage(remote.replace('"params":{}', '"params":{"outer":{"id":1,"id":2}}'))).toThrow('Invalid wire JSON.') },
      { name: 'valid Remote', run: () => expect(decodeMessage(remote).type).toBe('rpc.request') },
      { name: 'separate objects', run: () => expect(decodeMessage(JSON.stringify(createRpcRequest('harness.transport.describe', { left: { id: 1 }, right: { id: 2 } }))).type).toBe('rpc.request') },
    ])
  })

  it('handles escaped quotes, backslashes, and unicode-escaped duplicate keys', async () => {
    await runScenarios([
      {
        name: 'escaped quote and colon inside string value',
        run: () => expect(parseWireJson('{"a":"foo\\"bar\\":1","b":2}')).toEqual({ a: 'foo"bar":1', b: 2 }),
      },
      {
        name: 'escaped trailing backslash before closing quote',
        run: () => expect(parseWireJson('{"a\\\\":1,"b":"val\\\\","c":"x\\\\\\"y"}')).toEqual({ 'a\\': 1, b: 'val\\', c: 'x\\"y' }),
      },
      {
        name: 'duplicate escaped trailing backslash key',
        run: () => expect(() => parseWireJson('{"a\\\\":1,"a\\\\":2}')).toThrow('Invalid wire JSON.'),
      },
      {
        name: 'duplicate escaped quote key',
        run: () => expect(() => parseWireJson('{"a\\"b":1,"a\\"b":2}')).toThrow('Invalid wire JSON.'),
      },
      {
        name: 'unicode-escaped duplicate key',
        run: () => expect(() => parseWireJson('{"id":"1","\\u0069d":"2"}')).toThrow('Invalid wire JSON.'),
      },
      {
        name: 'whitespace around colon with duplicate key',
        run: () => expect(() => parseWireJson('{\n  "id"\t\r\n : 1,\n  "id" : 2\n}')).toThrow('Invalid wire JSON.'),
      },
      {
        name: 'escaped key distinct from unescaped key',
        run: () => expect(parseWireJson('{"a\\"b":1,"ab":2,"\\u0063":3}')).toEqual({ 'a"b': 1, ab: 2, c: 3 }),
      },
      {
        name: 'wide object with many unescaped keys and large string value',
        run: () => {
          const entries: string[] = []
          for (let i = 0; i < 2000; i += 1) entries.push(`"k${i}":${i}`)
          entries.push(`"blob":"${'A'.repeat(32768)}"`)
          const parsed = parseWireJson(`{${entries.join(',')}}`) as Record<string, unknown>
          expect(parsed.k0).toBe(0)
          expect(parsed.k1999).toBe(1999)
          expect((parsed.blob as string).length).toBe(32768)
          expect(() => parseWireJson(`{${entries.join(',')},"k0":999}`)).toThrow('Invalid wire JSON.')
        },
      },
    ])
  })

  it('validates canonical Base64URL ciphertexts and rejects non-canonical inputs', async () => {
    const makeRelay = (ciphertext: string) => JSON.stringify(createControlFrame('relay', {
      connectionId: 'connection-1',
      targetDeviceId: 'host-1',
      counter: 0,
      ciphertext,
    }))
    await runScenarios([
      { name: 'valid mod4=0', run: () => expect(decodeControlFrame(makeRelay('AQID')).type).toBe('relay') },
      { name: 'valid mod4=2 canonical trailing bits', run: () => expect(decodeControlFrame(makeRelay('AQ')).type).toBe('relay') },
      { name: 'valid mod4=3 canonical trailing bits', run: () => expect(decodeControlFrame(makeRelay('AQI')).type).toBe('relay') },
      { name: 'rejects empty string', run: () => expect(() => decodeControlFrame(makeRelay(''))).toThrow() },
      { name: 'rejects padding =', run: () => expect(() => decodeControlFrame(makeRelay('AQ=='))).toThrow() },
      { name: 'rejects standard base64 + and /', run: () => expect(() => decodeControlFrame(makeRelay('ab+d/w'))).toThrow() },
      { name: 'rejects whitespace', run: () => expect(() => decodeControlFrame(makeRelay('AQ ID'))).toThrow() },
      { name: 'rejects non-ASCII character', run: () => expect(() => decodeControlFrame(makeRelay('AQIé'))).toThrow() },
      { name: 'rejects remainder 1 length', run: () => expect(() => decodeControlFrame(makeRelay('AQIDA'))).toThrow() },
      { name: 'rejects non-canonical mod4=2 trailing bits', run: () => expect(() => decodeControlFrame(makeRelay('AR'))).toThrow() },
      { name: 'rejects non-canonical mod4=3 trailing bits', run: () => expect(() => decodeControlFrame(makeRelay('AQJ'))).toThrow() },
    ])
  })

  it('rejects invalid UTF-8 without exposing input', async () => {
    const invalid = Uint8Array.from([0x22, 0xc0, 0xaf, 0x22])
    await runScenarios([
      { name: 'Control bytes', run: () => expect(() => decodeControlFrame(invalid)).toThrow('Invalid wire JSON.') },
      { name: 'Remote bytes', run: () => expect(() => decodeMessage(invalid)).toThrow('Invalid wire JSON.') },
    ])
  })

  it('bounds and strictly parses independent Relay data envelopes', async () => {
    const relay = encodeRelayDataFrame(createRelayDataFrame('relay', {
      connectionId: 'connection-1',
      targetDeviceId: 'host-1',
      counter: 0,
      ciphertext: 'AQ',
    }))
    const duplicateEnvelopeId = relay.replace('"id":', '"id":"other","id":')
    const unknownEnvelopeField = relay.replace('"payload":', '"extra":true,"payload":')
    const oversized = `{"v":1,"id":"x","type":"relay","timestamp":1,"payload":${' '.repeat(MAX_RELAY_FRAME_BYTES)}}`
    await runScenarios([
      { name: 'duplicate envelope field', run: () => expect(() => decodeRelayDataFrame(duplicateEnvelopeId)).toThrow('Invalid Relay data frame.') },
      { name: 'unknown envelope field', run: () => expect(() => decodeRelayDataFrame(unknownEnvelopeField)).toThrow('Invalid Relay data frame.') },
      { name: 'oversized before JSON parse', run: () => expect(() => decodeRelayDataFrame(oversized)).toThrow('Relay frame exceeds its limit.') },
      { name: 'negotiated limit', run: () => expect(() => decodeRelayDataFrame(relay, { maxRelayFrameBytes: relay.length - 1 })).toThrow('Relay frame exceeds its limit.') },
    ])
  })
})
