import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { valueAt, type EquityPoint } from '@/hooks/useEquity'
import { formatUsdc } from '@/lib/format'

export const RANGES = [
  { id: '24H', label: '24H', seconds: 86_400 },
  { id: '1W', label: '1W', seconds: 7 * 86_400 },
  { id: '1M', label: '1M', seconds: 30 * 86_400 },
  { id: '3M', label: '3M', seconds: 91 * 86_400 },
  { id: '6M', label: '6M', seconds: 182 * 86_400 },
] as const
export type RangeId = (typeof RANGES)[number]['id']

/** Series colours, validated against the card surface (#121A2C) for lightness band, CVD and contrast. */
const SERIES = {
  total: { label: 'Total equity', color: '#8E7CF5' },
  available: { label: 'Wallet balance', color: '#D48A3C' },
} as const
type SeriesKey = keyof typeof SERIES

const H_DESKTOP = 280
const H_MOBILE = 210
const PAD = { top: 12, right: 52, bottom: 28, left: 0 }
const SAMPLES = 120

const toNum = (v: bigint) => Number(v) / 1e6
function compact(n: number) {
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K`
  if (n >= 100) return n.toFixed(0)
  if (n >= 10) return n.toFixed(1)
  return n === 0 ? '0' : n.toFixed(2)
}
/** 0 and three more evenly spaced, rounded ticks that clear the data. */
function yTicks(max: number) {
  if (max <= 0) return [0, 1, 2, 3, 4]
  const raw = (max * 1.08) / 4
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((s) => s * mag).find((s) => s >= raw) ?? raw
  return [0, 1, 2, 3, 4].map((i) => i * step)
}

/** Time ticks aligned to local hours or days, depending on the range. */
function xTicks(start: number, end: number, range: RangeId) {
  const out: number[] = []
  const d = new Date(start * 1000)
  if (range === '24H') {
    d.setMinutes(0, 0, 0)
    d.setHours(Math.ceil((d.getHours() + 1) / 3) * 3)
    while (d.getTime() / 1000 < end) { out.push(d.getTime() / 1000); d.setHours(d.getHours() + 3) }
  } else {
    const stepDays = range === '1W' ? 1 : range === '1M' ? 5 : range === '3M' ? 14 : 30
    d.setHours(0, 0, 0, 0)
    d.setDate(d.getDate() + 1)
    while (d.getTime() / 1000 < end) { out.push(d.getTime() / 1000); d.setDate(d.getDate() + stepDays) }
  }
  return out
}
const tickLabel = (t: number, range: RangeId) =>
  range === '24H'
    ? new Date(t * 1000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    : new Date(t * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const tipTime = (t: number, range: RangeId) =>
  new Date(t * 1000).toLocaleString('en-US', range === '24H' || range === '1W'
    ? { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }
    : { month: 'short', day: 'numeric', year: 'numeric' })

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

/** Step path: value holds until the next change, which is how balances behave. */
function stepPath(pts: { x: number; y: number }[]) {
  if (!pts.length) return ''
  let d = `M${pts[0].x},${pts[0].y}`
  for (let i = 1; i < pts.length; i++) d += `H${pts[i].x}V${pts[i].y}`
  return d
}

export default function EquityChart({
  points,
  opening,
  since,
  range,
  now,
  live,
  compactHeight,
}: {
  points: EquityPoint[]
  opening: bigint
  since?: number
  range: RangeId
  now: number
  live: { total: bigint; available: bigint }
  compactHeight: boolean
}) {
  const [wrap, width] = useWidth<HTMLDivElement>()
  const [hidden, setHidden] = useState<Record<SeriesKey, boolean>>({ total: false, available: false })
  const [cursor, setCursor] = useState<number | null>(null)
  const [table, setTable] = useState(false)
  const height = compactHeight ? H_MOBILE : H_DESKTOP

  const span = RANGES.find((r) => r.id === range)!.seconds
  const start = now - span
  // History before `since` is unknown (beyond what the explorer returned): the line starts there.
  const dataStart = since && since > start ? since : start
  const open: EquityPoint = { t: -Infinity, total: opening, available: opening }

  const series = useMemo(() => {
    const first = valueAt(points, dataStart, open)
    const inside = points.filter((p) => p.t > dataStart && p.t < now)
    return [{ ...first, t: dataStart }, ...inside, { t: now, ...live }]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, dataStart, now, live.total, live.available, opening])

  const max = Math.max(...series.flatMap((p) => [hidden.total ? 0 : toNum(p.total), hidden.available ? 0 : toNum(p.available)]))
  const ticks = yTicks(max)
  const yMax = ticks[ticks.length - 1]
  const plotW = Math.max(0, width - PAD.left - PAD.right)
  const plotH = height - PAD.top - PAD.bottom
  const x = (t: number) => PAD.left + ((t - start) / span) * plotW
  const y = (v: number) => PAD.top + plotH - (v / yMax) * plotH

  const path = (k: SeriesKey) => stepPath(series.map((p) => ({ x: x(p.t), y: y(toNum(p[k])) })))
  const totalPath = path('total')
  const area = totalPath ? `${totalPath}V${y(0)}H${x(series[0].t)}Z` : ''

  const grid = Array.from({ length: SAMPLES + 1 }, (_, i) => start + (span * i) / SAMPLES)
  const hoverT = cursor === null ? null : Math.max(grid[cursor], dataStart)
  const hoverV = hoverT === null ? null : hoverT >= now - span / SAMPLES ? { t: now, ...live } : valueAt(series, hoverT, { t: -Infinity, total: series[0].total, available: series[0].available })

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const rel = (e.clientX - rect.left - PAD.left) / plotW
    if (rel < 0 || rel > 1) return setCursor(null)
    setCursor(Math.round(rel * SAMPLES))
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      setCursor((c) => Math.min(SAMPLES, Math.max(0, (c ?? SAMPLES) + (e.key === 'ArrowLeft' ? -1 : 1))))
    } else if (e.key === 'Home') setCursor(0)
    else if (e.key === 'End') setCursor(SAMPLES)
    else if (e.key === 'Escape') setCursor(null)
  }

  // Keep at least ~72px per time label so they never collide on narrow screens.
  const allTicks = xTicks(start, now, range)
  const every = Math.max(1, Math.ceil(allTicks.length / Math.max(2, Math.floor(plotW / 72))))
  const xt = allTicks.filter((_, i) => i % every === 0)
  const tipLeft = hoverT === null ? 0 : x(hoverT)
  const tipOnLeft = tipLeft > plotW * 0.6

  // Table view: one row per x tick plus now, so every value is reachable without hovering.
  const rows = [...xt, now].map((t) => ({ t, v: t >= now ? { t: now, ...live } : valueAt(series, t, { t: -Infinity, total: series[0].total, available: series[0].available }) }))

  return (
    <div className="oc-chart" ref={wrap}>
      <div className="oc-chart__legend">
        {(Object.keys(SERIES) as SeriesKey[]).map((k) => (
          <button key={k} type="button" aria-pressed={!hidden[k]} onClick={() => setHidden((h) => ({ ...h, [k]: !h[k] }))}>
            <i className={k === 'total' ? 'rect' : 'line'} style={{ background: SERIES[k].color }} />
            {SERIES[k].label}
          </button>
        ))}
        <button type="button" className="oc-chart__table-btn" aria-pressed={table} onClick={() => setTable((v) => !v)}>{table ? 'Chart' : 'Table'}</button>
      </div>

      {table ? (
        <div className="oc-chart__table">
          <table>
            <thead><tr><th scope="col">Time</th><th scope="col">Total equity</th><th scope="col">Wallet balance</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.t}><td>{r.t < dataStart ? 'No data' : tipTime(r.t, range)}</td><td>{r.t < dataStart ? '–' : `${formatUsdc(r.v.total, 2, true)} USDC`}</td><td>{r.t < dataStart ? '–' : `${formatUsdc(r.v.available, 2, true)} USDC`}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="oc-chart__plot" style={{ height }}>
          {width > 0 && (
            <svg
              width={width}
              height={height}
              role="img"
              tabIndex={0}
              aria-label={`Total equity over the last ${range}: ${formatUsdc(series[0].total, 2, true)} to ${formatUsdc(live.total, 2, true)} USDC. Use left and right arrow keys to read values.`}
              onPointerMove={onMove}
              onPointerLeave={() => setCursor(null)}
              onKeyDown={onKey}
              onBlur={() => setCursor(null)}
            >
              {ticks.map((v) => (
                <g key={v}>
                  <line x1={PAD.left} x2={PAD.left + plotW} y1={y(v)} y2={y(v)} className="oc-chart__grid" />
                  <text x={width - 4} y={y(v) + 4} textAnchor="end" className="oc-chart__axis">{compact(v)}</text>
                </g>
              ))}
              {xt.map((t) => (
                <text key={t} x={x(t)} y={height - 8} textAnchor="middle" className="oc-chart__axis">{tickLabel(t, range)}</text>
              ))}
              {dataStart > start && (
                <text x={x(start) + 4} y={PAD.top + 14} className="oc-chart__axis">No data before {tipTime(dataStart, '6M')}</text>
              )}
              {!hidden.total && <path d={area} fill={SERIES.total.color} opacity={0.1} />}
              {/* Wallet balance first, so the total stays visible where the two are equal (no USDC in positions). */}
              {!hidden.available && <path d={path('available')} fill="none" stroke={SERIES.available.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}
              {!hidden.total && <path d={totalPath} fill="none" stroke={SERIES.total.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}
              {hoverT !== null && hoverV && (
                <g pointerEvents="none">
                  <line x1={tipLeft} x2={tipLeft} y1={PAD.top} y2={PAD.top + plotH} className="oc-chart__cross" />
                  {(Object.keys(SERIES) as SeriesKey[]).filter((k) => !hidden[k]).map((k) => (
                    <circle key={k} cx={tipLeft} cy={y(toNum(hoverV[k]))} r={4} fill={SERIES[k].color} stroke="#121a2c" strokeWidth={2} />
                  ))}
                </g>
              )}
            </svg>
          )}
          {hoverT !== null && hoverV && (
            <div className="oc-chart__tip" style={tipOnLeft ? { right: width - tipLeft + 12 } : { left: tipLeft + 12 }} role="status">
              <span className="oc-chart__tip-time">{tipTime(hoverT, range)}</span>
              {(Object.keys(SERIES) as SeriesKey[]).filter((k) => !hidden[k]).map((k) => (
                <span key={k} className="oc-chart__tip-row">
                  <i style={{ background: SERIES[k].color }} />
                  <b>{formatUsdc(hoverV[k], 2, true)}</b>
                  <span>{SERIES[k].label}</span>
                </span>
              ))}
              {!hidden.total && !hidden.available && (
                <span className="oc-chart__tip-row oc-chart__tip-row--plain">
                  <b>{formatUsdc(hoverV.total - hoverV.available, 2, true)}</b>
                  <span>In positions</span>
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
