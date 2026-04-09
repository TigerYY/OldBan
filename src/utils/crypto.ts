function b64ToBytes(b64: string) {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function bytesToB64(bytes: Uint8Array) {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}

export async function pbkdf2Hash(pin: string, salt: Uint8Array, iterations: number) {
  const enc = new TextEncoder()
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits', 'deriveKey'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    keyMaterial,
    256,
  )
  return new Uint8Array(bits)
}

export async function makePinRecord(pin: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const hash = await pbkdf2Hash(pin, salt, 120_000)
  return {
    pin_salt_b64: bytesToB64(salt),
    pin_hash_b64: bytesToB64(hash),
  }
}

export async function verifyPin(pin: string, record: { pin_salt_b64: string; pin_hash_b64: string }) {
  const salt = b64ToBytes(record.pin_salt_b64)
  const expected = b64ToBytes(record.pin_hash_b64)
  const got = await pbkdf2Hash(pin, salt, 120_000)
  if (got.length !== expected.length) return false
  let diff = 0
  for (let i = 0; i < got.length; i++) diff |= got[i] ^ expected[i]
  return diff === 0
}

export async function deriveAesKeyFromPassphrase(passphrase: string, salt: Uint8Array) {
  const enc = new TextEncoder()
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 210_000 },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function encryptJson(passphrase: string, data: unknown) {
  const enc = new TextEncoder()
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveAesKeyFromPassphrase(passphrase, salt)
  const plain = enc.encode(JSON.stringify(data))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain))
  return {
    v: 1,
    salt_b64: bytesToB64(salt),
    iv_b64: bytesToB64(iv),
    ct_b64: bytesToB64(ct),
  }
}

export async function decryptJson(passphrase: string, payload: { salt_b64: string; iv_b64: string; ct_b64: string }) {
  const dec = new TextDecoder()
  const salt = b64ToBytes(payload.salt_b64)
  const iv = b64ToBytes(payload.iv_b64)
  const ct = b64ToBytes(payload.ct_b64)
  const key = await deriveAesKeyFromPassphrase(passphrase, salt)
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct))
  return JSON.parse(dec.decode(plain))
}

