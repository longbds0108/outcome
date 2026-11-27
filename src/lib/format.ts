import { USDC_DECIMALS } from '@/config/network'

const UNIT = 10n ** BigInt(USDC_DECIMALS)

/** Grouped USDC amount, truncated (never rounded up) to `digits` decimals. Trailing zeros are trimmed unless `pad`. */
export function formatUsdc(value: bigint, digits = 2, pad = false): string {
  const neg = value < 0n
  const abs = neg ? -value : value
  const whole = abs / UNIT
  const d = Math.max(0, Math.min(USDC_DECIMALS, digits))
  const cut = (abs % UNIT).toString().padStart(USDC_DECIMALS, '0').slice(0, d)
  const frac = pad ? cut : cut.replace(/0+$/, '')
  const grouped = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${neg ? '-' : ''}${grouped}${frac ? `.${frac}` : ''}`
}

/** Exact, ungrouped amount suitable for an input field (round-trips with parseUsdcInput). */
export function formatUsdcExact(value: bigint): string {
  const neg = value < 0n
  const abs = neg ? -value : value
  const frac = (abs % UNIT).toString().padStart(USDC_DECIMALS, '0').replace(/0+$/, '')
  return `${neg ? '-' : ''}${abs / UNIT}${frac ? `.${frac}` : ''}`
}

/** Parses a positive USDC amount typed by a user. Returns undefined for empty, invalid, zero or over-precise input. */
export function parseUsdcInput(text: string): bigint | undefined {
  const t = text.trim().replace(/,/g, '')
  if (!/^\d*\.?\d*$/.test(t) || t === '' || t === '.') return undefined
  const [w = '', f = ''] = t.split('.')
  if (f.length > USDC_DECIMALS) return undefined
  const value = BigInt(w || '0') * UNIT + BigInt((f || '').padEnd(USDC_DECIMALS, '0') || '0')
  return value > 0n ? value : undefined
}

/** Share of `part` in `total` as a 0-100 number; 0 when the total is empty. */
export function sharePct(part: bigint, total: bigint): number {
  if (total <= 0n) return 0
  return Number((part * 10_000n) / total) / 100
}

export function shortAddress(addr?: string): string {
  if (!addr) return ''
  return addr.length > 12 ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : addr
}

/** Unix seconds to a short local date and time. */
export function formatDateTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '–'
  // Fixed "dd/mm/yyyy, hh:mm" (24h, local time zone) regardless of browser locale.
  return new Date(seconds * 1000).toLocaleString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

/** Compact duration from seconds, two largest non-zero units: "3d 4h", "12m 5s". */
export function formatDuration(seconds: number): string {
  let rest = Math.max(0, Math.floor(seconds))
  const parts: string[] = []
  for (const [label, size] of [['d', 86_400], ['h', 3_600], ['m', 60], ['s', 1]] as const) {
    const n = Math.floor(rest / size)
    rest -= n * size
    if (n > 0) parts.push(`${n}${label}`)
  }
  return parts.slice(0, 2).join(' ') || '0s'
}

/** Close time with month name and the viewer's time zone, e.g. "Dec 31, 2026, 23:59 GMT+7". */
export function formatCloseTime(seconds: number, withZone = true): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '–'
  return new Date(seconds * 1000).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    ...(withZone ? { timeZoneName: 'short' } : {}),
  })
}

/** Short date only, e.g. "Dec 31". */
export function formatShortDate(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '–'
  return new Date(seconds * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
