import { describe, expect, it } from 'vitest'
import { webcrypto } from 'node:crypto'
import { decryptJson, encryptJson, makePinRecord, verifyPin } from '@/utils/crypto'

if (!globalThis.crypto || !('subtle' in globalThis.crypto)) {
  Object.defineProperty(globalThis, 'crypto', {
    value: webcrypto,
    configurable: true,
  })
}

describe('crypto utils', () => {
  it('pin verify works', async () => {
    const rec = await makePinRecord('1234')
    await expect(verifyPin('1234', rec)).resolves.toBe(true)
    await expect(verifyPin('1235', rec)).resolves.toBe(false)
  })

  it('encrypt/decrypt json works', async () => {
    const plain = { a: 1, b: 'x', c: [1, 2, 3] }
    const payload = await encryptJson('passphrase', plain)
    const out = await decryptJson('passphrase', payload)
    expect(out).toEqual(plain)
  })
})
