export type TelemetryEvent = {
  id: string
  ts: number
  name: string
  props?: Record<string, unknown>
}

const DEVICE_KEY = 'mama_device_id_v1'
const EVENTS_KEY = 'mama_telemetry_events_v1'
const MAX_EVENTS = 800

export function getDeviceId(): string {
  try {
    const existed = localStorage.getItem(DEVICE_KEY)
    if (existed) return existed
    const created = crypto.randomUUID()
    localStorage.setItem(DEVICE_KEY, created)
    return created
  } catch {
    return 'unknown'
  }
}

export function getTelemetrySeed(accountId?: string | null): string {
  return accountId || getDeviceId()
}

function readEvents(): TelemetryEvent[] {
  try {
    const raw = localStorage.getItem(EVENTS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed as TelemetryEvent[]
  } catch {
    return []
  }
}

function writeEvents(events: TelemetryEvent[]) {
  try {
    localStorage.setItem(EVENTS_KEY, JSON.stringify(events.slice(-MAX_EVENTS)))
  } catch {
    return
  }
}

export function track(name: string, props?: Record<string, unknown>) {
  const ev: TelemetryEvent = {
    id: crypto.randomUUID(),
    ts: Date.now(),
    name,
    props,
  }
  const events = readEvents()
  events.push(ev)
  writeEvents(events)
}

export function getTelemetrySummary() {
  const events = readEvents()
  const byName = events.reduce<Record<string, number>>((acc, e) => {
    acc[e.name] = (acc[e.name] || 0) + 1
    return acc
  }, {})
  const lastTs = events.length ? events[events.length - 1].ts : null
  return {
    total: events.length,
    lastTs,
    byName,
  }
}

export function exportTelemetryBlob(): Blob {
  const payload = {
    version: 1,
    exported_at: new Date().toISOString(),
    device_id: getDeviceId(),
    events: readEvents(),
  }
  return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' })
}

export function clearTelemetry() {
  try {
    localStorage.removeItem(EVENTS_KEY)
  } catch {
    return
  }
}

