import { describe, expect, it, vi } from 'vitest'
import { chachaPoly } from '@lukeburns/clatterjs'
import {
  NoiseIkSession,
  createNoisePrologue,
  fromBase64Url,
  generateKeyPair,
  toBase64Url,
} from '../src/index.js'
import {
  NODE_CHACHA_VECTOR,
  createNodeChaChaCiphers,
  defaultNodeChaChaDecryptor,
  defaultNodeChaChaEncryptor,
  encodeNoiseNonce,
  type NodeCryptoLike,
} from '../src/node-chacha-poly.js'

const MAX_UINT64 = (1n << 64n) - 1n

function pureJsEncrypt(key: Uint8Array, nonce: bigint, ad: Uint8Array, plaintext: Uint8Array): Uint8Array {
  const out = new Uint8Array(plaintext.byteLength + 16)
  chachaPoly.encrypt(key, nonce, ad, plaintext, out)
  return out
}

function pureJsDecrypt(key: Uint8Array, nonce: bigint, ad: Uint8Array, ciphertext: Uint8Array): Uint8Array {
  const out = new Uint8Array(ciphertext.byteLength - 16)
  chachaPoly.decrypt(key, nonce, ad, ciphertext, out)
  return out
}

describe('Node.js OpenSSL ChaCha20-Poly1305 default helper', () => {
  it('matches NODE_CHACHA_VECTOR for nonce encoding, encryption, and decryption', () => {
    const ciphers = createNodeChaChaCiphers()
    expect(ciphers).toBeDefined()

    const key = fromBase64Url(NODE_CHACHA_VECTOR.key)
    const ad = fromBase64Url(NODE_CHACHA_VECTOR.ad)
    const plaintext = fromBase64Url(NODE_CHACHA_VECTOR.plaintext)
    const expected = fromBase64Url(NODE_CHACHA_VECTOR.expected)

    expect(toBase64Url(encodeNoiseNonce(NODE_CHACHA_VECTOR.nonceValue))).toBe(NODE_CHACHA_VECTOR.nonce)

    const encrypted = ciphers!.encrypt(key, NODE_CHACHA_VECTOR.nonceValue, ad, plaintext)
    expect(encrypted.constructor).toBe(Uint8Array)
    expect(toBase64Url(encrypted)).toBe(NODE_CHACHA_VECTOR.expected)

    const decrypted = ciphers!.decrypt(key, NODE_CHACHA_VECTOR.nonceValue, ad, expected)
    expect(decrypted.constructor).toBe(Uint8Array)
    expect(decrypted).toEqual(plaintext)
  })

  it('handles boundary nonces and rejects out-of-range nonces', () => {
    const ciphers = createNodeChaChaCiphers()!
    const key = new Uint8Array(32).fill(0x5a)
    const ad = new TextEncoder().encode('boundary-nonce-aad')
    const plaintext = new TextEncoder().encode('boundary-nonce-payload')

    for (const nonce of [0n, 1n, (1n << 53n) + 1n, MAX_UINT64]) {
      const nodeCt = ciphers.encrypt(key, nonce, ad, plaintext)
      const jsCt = pureJsEncrypt(key, nonce, ad, plaintext)
      expect(nodeCt).toEqual(jsCt)
      expect(ciphers.decrypt(key, nonce, ad, nodeCt)).toEqual(plaintext)
      expect(pureJsDecrypt(key, nonce, ad, nodeCt)).toEqual(plaintext)
    }

    expect(() => encodeNoiseNonce(-1n)).toThrow(RangeError)
    expect(() => encodeNoiseNonce(1n << 64n)).toThrow(RangeError)
    expect(() => ciphers.encrypt(key, -1n, ad, plaintext)).toThrow(RangeError)
    expect(() => ciphers.encrypt(key, 1n << 64n, ad, plaintext)).toThrow(RangeError)
    expect(() => ciphers.decrypt(key, -1n, ad, new Uint8Array(16))).toThrow(RangeError)
    expect(() => ciphers.decrypt(key, 1n << 64n, ad, new Uint8Array(16))).toThrow(RangeError)
  })

  it('supports empty and non-empty plaintexts and AAD, returning plain Uint8Array', () => {
    const ciphers = createNodeChaChaCiphers()!
    const key = new Uint8Array(32)
    for (let i = 0; i < key.length; i += 1) key[i] = i + 1

    const plaintexts = [new Uint8Array(0), new TextEncoder().encode('hello noise'), new Uint8Array(4096).fill(0xab)]
    const ads = [new Uint8Array(0), new TextEncoder().encode('handshake-hash')]

    let nonce = 0n
    for (const pt of plaintexts) {
      for (const ad of ads) {
        const encrypted = ciphers.encrypt(key, nonce, ad, pt)
        expect(Object.getPrototypeOf(encrypted)).toBe(Uint8Array.prototype)
        expect(encrypted).toEqual(pureJsEncrypt(key, nonce, ad, pt))

        const decrypted = ciphers.decrypt(key, nonce, ad, encrypted)
        expect(Object.getPrototypeOf(decrypted)).toBe(Uint8Array.prototype)
        expect(decrypted).toEqual(pt)
        nonce += 1n
      }
    }
  })

  it('respects non-zero subarray byteOffset views for key, AAD, plaintext, and ciphertext', () => {
    const ciphers = createNodeChaChaCiphers()!
    const backing = new Uint8Array(256)
    for (let i = 0; i < backing.length; i += 1) backing[i] = (i * 17 + 3) & 0xff

    const key = backing.subarray(7, 39)
    const ad = backing.subarray(45, 68)
    const plaintext = backing.subarray(80, 145)

    const encrypted = ciphers.encrypt(key, 42n, ad, plaintext)
    expect(encrypted).toEqual(pureJsEncrypt(key, 42n, ad, plaintext))

    const ctBacking = new Uint8Array(encrypted.byteLength + 23).fill(0xee)
    ctBacking.set(encrypted, 11)
    const ctView = ctBacking.subarray(11, 11 + encrypted.byteLength)

    const decrypted = ciphers.decrypt(key, 42n, ad, ctView)
    expect(decrypted).toEqual(plaintext)
  })

  it('fails closed on tampered tags, wrong keys, wrong AAD, and truncated ciphertexts', () => {
    const ciphers = createNodeChaChaCiphers()!
    const key = new Uint8Array(32).fill(0x11)
    const wrongKey = new Uint8Array(32).fill(0x22)
    const ad = new TextEncoder().encode('aad-a')
    const wrongAd = new TextEncoder().encode('aad-b')
    const plaintext = new TextEncoder().encode('secret-frame')

    const ciphertext = ciphers.encrypt(key, 7n, ad, plaintext)

    const tamperedTag = Uint8Array.from(ciphertext)
    tamperedTag[tamperedTag.byteLength - 1]! ^= 0x01
    expect(() => ciphers.decrypt(key, 7n, ad, tamperedTag)).toThrow()

    const tamperedBody = Uint8Array.from(ciphertext)
    tamperedBody[0]! ^= 0x80
    expect(() => ciphers.decrypt(key, 7n, ad, tamperedBody)).toThrow()

    expect(() => ciphers.decrypt(wrongKey, 7n, ad, ciphertext)).toThrow()
    expect(() => ciphers.decrypt(key, 7n, wrongAd, ciphertext)).toThrow()
    expect(() => ciphers.decrypt(key, 8n, ad, ciphertext)).toThrow()

    for (const shortLen of [0, 1, 15]) {
      expect(() => ciphers.decrypt(key, 7n, ad, new Uint8Array(shortLen))).toThrow(RangeError)
    }
  })

  it('rejects broken providers during self-test', () => {
    const realCrypto = (globalThis as {
      process?: { getBuiltinModule?: (id: string) => unknown }
    }).process!.getBuiltinModule!('node:crypto') as NodeCryptoLike

    // Provider that returns wrong ciphertext on encrypt
    const wrongEncryptProvider: NodeCryptoLike = {
      createCipheriv(alg, key, iv, opts) {
        const inner = realCrypto.createCipheriv(alg, key, iv, opts)
        return {
          setAAD: (buf) => inner.setAAD(buf),
          update: (data) => {
            const out = Uint8Array.from(inner.update(data))
            if (out.byteLength > 0) out[0]! ^= 0xff
            return out
          },
          final: () => inner.final(),
          getAuthTag: () => inner.getAuthTag(),
        }
      },
      createDecipheriv: (...args) => realCrypto.createDecipheriv(...args),
    }
    expect(createNodeChaChaCiphers(() => wrongEncryptProvider)).toBeUndefined()

    // Provider that returns wrong plaintext on decrypt
    const wrongDecryptProvider: NodeCryptoLike = {
      createCipheriv: (...args) => realCrypto.createCipheriv(...args),
      createDecipheriv(alg, key, iv, opts) {
        const inner = realCrypto.createDecipheriv(alg, key, iv, opts)
        return {
          setAAD: (buf) => inner.setAAD(buf),
          setAuthTag: (tag) => inner.setAuthTag(tag),
          update: (data) => {
            const out = Uint8Array.from(inner.update(data))
            if (out.byteLength > 0) out[0]! ^= 0xff
            return out
          },
          final: () => inner.final(),
        }
      },
    }
    expect(createNodeChaChaCiphers(() => wrongDecryptProvider)).toBeUndefined()

    // Provider that skips AEAD tag verification
    const skipsTagVerificationProvider: NodeCryptoLike = {
      createCipheriv: (...args) => realCrypto.createCipheriv(...args),
      createDecipheriv(alg, key, iv, opts) {
        const inner = realCrypto.createDecipheriv(alg, key, iv, opts)
        return {
          setAAD: (buf) => inner.setAAD(buf),
          setAuthTag: (tag) => inner.setAuthTag(tag),
          update: (data) => inner.update(data),
          final: () => {
            try {
              return inner.final()
            } catch {
              return new Uint8Array(0)
            }
          },
        }
      },
    }
    expect(createNodeChaChaCiphers(() => skipsTagVerificationProvider)).toBeUndefined()

    // Provider missing chacha20-poly1305 (e.g. strict FIPS OpenSSL)
    const unsupportedCipherProvider: NodeCryptoLike = {
      createCipheriv() {
        throw new Error('Unknown cipher chacha20-poly1305')
      },
      createDecipheriv() {
        throw new Error('Unknown cipher chacha20-poly1305')
      },
    }
    expect(createNodeChaChaCiphers(() => unsupportedCipherProvider)).toBeUndefined()
  })

  it('falls back to undefined when process, getBuiltinModule, or node:crypto is absent or throws', () => {
    expect(createNodeChaChaCiphers(() => undefined)).toBeUndefined()
    expect(createNodeChaChaCiphers(() => null)).toBeUndefined()
    expect(createNodeChaChaCiphers(() => ({}))).toBeUndefined()
    expect(createNodeChaChaCiphers(() => {
      throw new Error('module unavailable')
    })).toBeUndefined()

    const processDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'process')
    try {
      // Missing globalThis.process (e.g. browser / worker)
      Object.defineProperty(globalThis, 'process', {
        value: undefined,
        configurable: true,
        writable: true,
      })
      expect(createNodeChaChaCiphers()).toBeUndefined()

      // Polyfilled process lacking getBuiltinModule (e.g. React Native / older Node)
      Object.defineProperty(globalThis, 'process', {
        value: { env: {} },
        configurable: true,
        writable: true,
      })
      expect(createNodeChaChaCiphers()).toBeUndefined()

      // getBuiltinModule throws
      Object.defineProperty(globalThis, 'process', {
        value: {
          getBuiltinModule() {
            throw new Error('blocked')
          },
        },
        configurable: true,
        writable: true,
      })
      expect(createNodeChaChaCiphers()).toBeUndefined()
    } finally {
      if (processDescriptor) {
        Object.defineProperty(globalThis, 'process', processDescriptor)
      }
    }
  })

  it('provides cached default encryptor and decryptor on Node.js', () => {
    const enc1 = defaultNodeChaChaEncryptor()
    const enc2 = defaultNodeChaChaEncryptor()
    const dec1 = defaultNodeChaChaDecryptor()
    const dec2 = defaultNodeChaChaDecryptor()
    expect(enc1).toBeTypeOf('function')
    expect(dec1).toBeTypeOf('function')
    expect(enc1).toBe(enc2)
    expect(dec1).toBe(dec2)
  })

  it('interoperates bidirectionally in NoiseIkSession between Node OpenSSL default and pure-JS chachaPoly', () => {
    const host = generateKeyPair()
    const client = generateKeyPair()
    const prologue = createNoisePrologue('conn-interop', 'host-1', 'client-1')

    const pureJsOptions = {
      encryptChaChaPoly: () => undefined,
      decryptChaChaPoly: () => undefined,
    }

    // Direction 1: Node OpenSSL initiator <-> pure-JS responder
    {
      const initiator = new NoiseIkSession({
        role: 'initiator',
        localPrivateKey: client.privateKey,
        localPublicKey: client.publicKey,
        remotePublicKey: host.publicKey,
        prologue,
      })
      const responder = new NoiseIkSession({
        role: 'responder',
        localPrivateKey: host.privateKey,
        localPublicKey: host.publicKey,
        remotePublicKey: client.publicKey,
        prologue,
        ...pureJsOptions,
      })

      const hs1Payload = new TextEncoder().encode('client-hello')
      const hs2Payload = new TextEncoder().encode('host-hello')
      expect(responder.readHandshake(initiator.writeHandshake(hs1Payload))).toEqual(hs1Payload)
      expect(initiator.readHandshake(responder.writeHandshake(hs2Payload))).toEqual(hs2Payload)
      expect(initiator.complete).toBe(true)
      expect(responder.complete).toBe(true)

      for (const size of [0, 1, 256, 4096, 49152]) {
        const msg = new Uint8Array(size)
        for (let i = 0; i < size; i += 1) msg[i] = (i * 31 + size) & 0xff
        expect(responder.decrypt(initiator.encrypt(msg))).toEqual(msg)
        expect(initiator.decrypt(responder.encrypt(msg))).toEqual(msg)
      }
    }

    // Direction 2: pure-JS initiator <-> Node OpenSSL responder
    {
      const initiator = new NoiseIkSession({
        role: 'initiator',
        localPrivateKey: client.privateKey,
        localPublicKey: client.publicKey,
        remotePublicKey: host.publicKey,
        prologue,
        ...pureJsOptions,
      })
      const responder = new NoiseIkSession({
        role: 'responder',
        localPrivateKey: host.privateKey,
        localPublicKey: host.publicKey,
        remotePublicKey: client.publicKey,
        prologue,
      })

      const hs1Payload = new TextEncoder().encode('client-hello-2')
      const hs2Payload = new TextEncoder().encode('host-hello-2')
      expect(responder.readHandshake(initiator.writeHandshake(hs1Payload))).toEqual(hs1Payload)
      expect(initiator.readHandshake(responder.writeHandshake(hs2Payload))).toEqual(hs2Payload)

      for (const size of [0, 17, 1024, 49152]) {
        const msg = new Uint8Array(size).fill((size + 7) & 0xff)
        expect(responder.decrypt(initiator.encrypt(msg))).toEqual(msg)
        expect(initiator.decrypt(responder.encrypt(msg))).toEqual(msg)
      }
    }
  })

  it('keeps caller-supplied cipher hooks at higher priority than Node OpenSSL defaults', () => {
    const host = generateKeyPair()
    const client = generateKeyPair()
    const prologue = createNoisePrologue('conn-priority', 'host-1', 'client-1')

    const customEncrypt = vi.fn(pureJsEncrypt)
    const customDecrypt = vi.fn(pureJsDecrypt)

    const initiator = new NoiseIkSession({
      role: 'initiator',
      localPrivateKey: client.privateKey,
      localPublicKey: client.publicKey,
      remotePublicKey: host.publicKey,
      prologue,
      encryptChaChaPoly: customEncrypt,
      decryptChaChaPoly: customDecrypt,
    })
    const responder = new NoiseIkSession({
      role: 'responder',
      localPrivateKey: host.privateKey,
      localPublicKey: host.publicKey,
      remotePublicKey: client.publicKey,
      prologue,
    })

    responder.readHandshake(initiator.writeHandshake())
    initiator.readHandshake(responder.writeHandshake())

    const payload = new TextEncoder().encode('custom-hook-priority')
    expect(responder.decrypt(initiator.encrypt(payload))).toEqual(payload)
    expect(initiator.decrypt(responder.encrypt(payload))).toEqual(payload)
    expect(customEncrypt).toHaveBeenCalled()
    expect(customDecrypt).toHaveBeenCalled()
  })
})
