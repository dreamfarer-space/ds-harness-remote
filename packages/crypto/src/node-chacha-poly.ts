import { fromBase64Url, toBase64Url } from './index.js'

export interface NodeAeadCipher {
  setAAD(buffer: Uint8Array): unknown
  update(data: Uint8Array): Uint8Array
  final(): Uint8Array
  getAuthTag(): Uint8Array
}

export interface NodeAeadDecipher {
  setAAD(buffer: Uint8Array): unknown
  setAuthTag(tag: Uint8Array): unknown
  update(data: Uint8Array): Uint8Array
  final(): Uint8Array
}

export interface NodeCryptoLike {
  createCipheriv(
    algorithm: 'chacha20-poly1305',
    key: Uint8Array,
    iv: Uint8Array,
    options: { authTagLength: 16 },
  ): NodeAeadCipher
  createDecipheriv(
    algorithm: 'chacha20-poly1305',
    key: Uint8Array,
    iv: Uint8Array,
    options: { authTagLength: 16 },
  ): NodeAeadDecipher
}

export type NodeChaChaEncryptor = (
  key: Uint8Array,
  nonce: bigint,
  ad: Uint8Array,
  plaintext: Uint8Array,
) => Uint8Array

export type NodeChaChaDecryptor = (
  key: Uint8Array,
  nonce: bigint,
  ad: Uint8Array,
  ciphertext: Uint8Array,
) => Uint8Array

export interface NodeChaChaCiphers {
  encrypt: NodeChaChaEncryptor
  decrypt: NodeChaChaDecryptor
}

const CHACHA_POLY_TAG_BYTES = 16
const MAX_NOISE_NONCE = 0xffff_ffff_ffff_ffffn

/**
 * Cross-provider test vector matching NATIVE_CHACHA_VECTOR (unpadded base64url),
 * exercising a >2^53 Noise nonce: (1n << 53n) + 1n.
 */
export const NODE_CHACHA_VECTOR = {
  key: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  nonce: 'AAAAAAEAAAAAACAA',
  nonceValue: (1n << 53n) + 1n,
  ad: 'RFNIIG5hdGl2ZSBDaGFDaGFQb2x5IHNlbGYtdGVzdA',
  plaintext: 'TmF0aXZlIHByb3ZpZGVyIGJ5dGUgY29tcGF0aWJpbGl0eQ',
  expected: 'VhiMtTUfroGQG-Xjv1dXbT0r9RNYHK2HC1P9_4bNGrV7C9P_qCcrRRc-6l8wAQCKF3M',
} as const

export function encodeNoiseNonce(nonce: bigint): Uint8Array {
  if (nonce < 0n || nonce > MAX_NOISE_NONCE) {
    throw new RangeError(`Noise nonce out of uint64 range: ${nonce}`)
  }
  const iv = new Uint8Array(12)
  new DataView(iv.buffer).setBigUint64(4, nonce, true)
  return iv
}

function isNodeCryptoLike(value: unknown): value is NodeCryptoLike {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as { createCipheriv?: unknown; createDecipheriv?: unknown }
  return typeof candidate.createCipheriv === 'function'
    && typeof candidate.createDecipheriv === 'function'
}

function loadDefaultNodeCrypto(): unknown {
  const proc = (globalThis as {
    process?: { getBuiltinModule?: (id: string) => unknown }
  }).process
  if (typeof proc !== 'object' || proc === null) return undefined
  if (typeof proc.getBuiltinModule !== 'function') return undefined
  return proc.getBuiltinModule('node:crypto')
}

function encryptWithNodeCrypto(
  nodeCrypto: NodeCryptoLike,
  key: Uint8Array,
  nonce: bigint,
  ad: Uint8Array,
  plaintext: Uint8Array,
): Uint8Array {
  const iv = encodeNoiseNonce(nonce)
  const cipher = nodeCrypto.createCipheriv('chacha20-poly1305', key, iv, {
    authTagLength: CHACHA_POLY_TAG_BYTES,
  })
  if (ad.byteLength > 0) {
    cipher.setAAD(ad)
  }
  const part1 = cipher.update(plaintext)
  const part2 = cipher.final()
  const tag = cipher.getAuthTag()
  if (tag.byteLength !== CHACHA_POLY_TAG_BYTES) {
    throw new Error(`Unexpected ChaCha20-Poly1305 auth tag length: ${tag.byteLength}`)
  }
  const out = new Uint8Array(part1.byteLength + part2.byteLength + tag.byteLength)
  out.set(part1, 0)
  if (part2.byteLength > 0) {
    out.set(part2, part1.byteLength)
  }
  out.set(tag, part1.byteLength + part2.byteLength)
  return out
}

function decryptWithNodeCrypto(
  nodeCrypto: NodeCryptoLike,
  key: Uint8Array,
  nonce: bigint,
  ad: Uint8Array,
  ciphertext: Uint8Array,
): Uint8Array {
  if (ciphertext.byteLength < CHACHA_POLY_TAG_BYTES) {
    throw new RangeError(`ChaCha20-Poly1305 ciphertext too short: ${ciphertext.byteLength}`)
  }
  const iv = encodeNoiseNonce(nonce)
  const tagOffset = ciphertext.byteLength - CHACHA_POLY_TAG_BYTES
  const body = ciphertext.subarray(0, tagOffset)
  const tag = ciphertext.subarray(tagOffset)
  const decipher = nodeCrypto.createDecipheriv('chacha20-poly1305', key, iv, {
    authTagLength: CHACHA_POLY_TAG_BYTES,
  })
  if (ad.byteLength > 0) {
    decipher.setAAD(ad)
  }
  decipher.setAuthTag(tag)
  const part1 = decipher.update(body)
  const part2 = decipher.final()
  const out = new Uint8Array(part1.byteLength + part2.byteLength)
  out.set(part1, 0)
  if (part2.byteLength > 0) {
    out.set(part2, part1.byteLength)
  }
  return out
}

export function createNodeChaChaCiphers(
  loader: () => unknown = loadDefaultNodeCrypto,
): NodeChaChaCiphers | undefined {
  let rawModule: unknown
  try {
    rawModule = loader()
  } catch {
    return undefined
  }
  if (!isNodeCryptoLike(rawModule)) return undefined
  const nodeCrypto = rawModule

  const encrypt: NodeChaChaEncryptor = (key, nonce, ad, plaintext) =>
    encryptWithNodeCrypto(nodeCrypto, key, nonce, ad, plaintext)
  const decrypt: NodeChaChaDecryptor = (key, nonce, ad, ciphertext) =>
    decryptWithNodeCrypto(nodeCrypto, key, nonce, ad, ciphertext)

  // Verify encrypt output, valid decrypt output, and fail-closed AEAD tag rejection.
  try {
    const key = fromBase64Url(NODE_CHACHA_VECTOR.key)
    const ad = fromBase64Url(NODE_CHACHA_VECTOR.ad)
    const plaintext = fromBase64Url(NODE_CHACHA_VECTOR.plaintext)
    const expectedCiphertext = fromBase64Url(NODE_CHACHA_VECTOR.expected)
    const nonce = NODE_CHACHA_VECTOR.nonceValue

    const encrypted = encrypt(key, nonce, ad, plaintext)
    if (toBase64Url(encrypted) !== NODE_CHACHA_VECTOR.expected) {
      return undefined
    }

    const decrypted = decrypt(key, nonce, ad, expectedCiphertext)
    if (toBase64Url(decrypted) !== NODE_CHACHA_VECTOR.plaintext) {
      return undefined
    }

    const tampered = Uint8Array.from(expectedCiphertext)
    tampered[tampered.byteLength - 1]! ^= 0x01
    let rejected = false
    try {
      decrypt(key, nonce, ad, tampered)
    } catch {
      rejected = true
    }
    if (!rejected) {
      return undefined
    }
  } catch {
    return undefined
  }

  return { encrypt, decrypt }
}

let initialized = false
let cachedCiphers: NodeChaChaCiphers | undefined

function getDefaultNodeChaChaCiphers(): NodeChaChaCiphers | undefined {
  if (!initialized) {
    initialized = true
    cachedCiphers = createNodeChaChaCiphers()
  }
  return cachedCiphers
}

export function defaultNodeChaChaEncryptor(): NodeChaChaEncryptor | undefined {
  return getDefaultNodeChaChaCiphers()?.encrypt
}

export function defaultNodeChaChaDecryptor(): NodeChaChaDecryptor | undefined {
  return getDefaultNodeChaChaCiphers()?.decrypt
}
