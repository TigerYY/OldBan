import { getTelemetrySeed } from '@/utils/telemetry'

export type ABVariant = 'A' | 'B'

const FORCED_KEY = 'mama_experiment_forced_v1'

function hashToInt(input: string): number {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function readForced(): Record<string, ABVariant> {
  try {
    const raw = localStorage.getItem(FORCED_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object') return {}
    return parsed as Record<string, ABVariant>
  } catch {
    return {}
  }
}

function writeForced(next: Record<string, ABVariant>) {
  try {
    localStorage.setItem(FORCED_KEY, JSON.stringify(next))
  } catch {
    return
  }
}

export function setForcedVariant(name: string, variant: ABVariant | null) {
  const forced = readForced()
  if (!variant) {
    delete forced[name]
  } else {
    forced[name] = variant
  }
  writeForced(forced)
}

export function getForcedVariant(name: string): ABVariant | null {
  const forced = readForced()
  return forced[name] || null
}

export function getABVariant(name: string, accountId?: string | null): ABVariant {
  const forced = getForcedVariant(name)
  if (forced) return forced
  const seed = getTelemetrySeed(accountId)
  const n = hashToInt(`${name}:${seed}`)
  return n % 2 === 0 ? 'A' : 'B'
}

