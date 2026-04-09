import type { LocalDbState } from '@/db/localDb'
import { decryptJson, encryptJson } from '@/utils/crypto'

export type EncryptedBundle = {
  v: 1
  salt_b64: string
  iv_b64: string
  ct_b64: string
}

export async function exportEncryptedBundle(passphrase: string, db: LocalDbState) {
  const payload = await encryptJson(passphrase, { kind: 'mama_bundle', version: 1, db })
  return new Blob([JSON.stringify(payload)], { type: 'application/json' })
}

export async function importEncryptedBundle(passphrase: string, file: File): Promise<LocalDbState> {
  const text = await file.text()
  const payload = JSON.parse(text) as EncryptedBundle
  const decoded = await decryptJson(passphrase, payload)
  if (!decoded || decoded.kind !== 'mama_bundle' || decoded.version !== 1 || !decoded.db) {
    throw new Error('非法数据包')
  }
  return decoded.db as LocalDbState
}

