import { webcrypto } from 'node:crypto'
import { writeFileSync } from 'node:fs'

if (!globalThis.crypto || !('subtle' in globalThis.crypto)) {
  Object.defineProperty(globalThis, 'crypto', {
    value: webcrypto,
    configurable: true,
  })
}

function bytesToB64(bytes) {
  return Buffer.from(bytes).toString('base64')
}

async function deriveAesKey(passphrase, salt) {
  const enc = new TextEncoder()
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 210_000 },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt'],
  )
}

async function encryptJson(passphrase, data) {
  const enc = new TextEncoder()
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveAesKey(passphrase, salt)
  const plain = enc.encode(JSON.stringify(data))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain))
  return {
    v: 1,
    salt_b64: bytesToB64(salt),
    iv_b64: bytesToB64(iv),
    ct_b64: bytesToB64(ct),
  }
}

function uuid() {
  return crypto.randomUUID()
}

function makePatient(i) {
  return { id: uuid(), label: `压力测试患者${i + 1}`, created_at: new Date().toISOString() }
}

function makeMeasurement(pid, aid, code, value, unit, measured_at) {
  return {
    id: uuid(),
    patient_id: pid,
    recorded_by_account_id: aid,
    metric_code: code,
    metric_value: value,
    unit,
    measured_at,
    note: null,
    source: 'manual',
    created_at: new Date().toISOString(),
  }
}

async function main() {
  const passphrase = process.env.MAMA_BUNDLE_PASSPHRASE || 'mama-demo-pass'
  const accountId = uuid()
  const patients = []
  const measurements = []

  const now = Date.now()
  for (let i = 0; i < 10; i++) {
    const p = makePatient(i)
    patients.push(p)
    for (let d = 0; d < 7; d++) {
      const base = new Date(now - d * 24 * 60 * 60 * 1000)
      const measured = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 8, 0, 0).toISOString()
      measurements.push(makeMeasurement(p.id, accountId, 'bp_systolic', 120 + (i % 5), 'mmHg', measured))
      measurements.push(makeMeasurement(p.id, accountId, 'bp_diastolic', 70 + (i % 3), 'mmHg', measured))
      measurements.push(makeMeasurement(p.id, accountId, 'bg_fasting', 9 + (i % 4) * 0.5, 'mmol/L', measured))
    }
  }

  const db = {
    version: 1,
    accounts: [],
    patients,
    links: [],
    measurements,
  }

  const start = performance.now()
  const payload = await encryptJson(passphrase, { kind: 'mama_bundle', version: 1, db })
  const end = performance.now()

  writeFileSync('stress_bundle_10_groups.json', JSON.stringify(payload))

  const sizeKb = Buffer.byteLength(JSON.stringify(payload), 'utf8') / 1024
  console.log(`生成完成: patients=${patients.length} measurements=${measurements.length}`)
  console.log(`加密耗时: ${(end - start).toFixed(1)}ms 文件大小: ${sizeKb.toFixed(1)}KB`)
  console.log('输出文件: stress_bundle_10_groups.json')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
