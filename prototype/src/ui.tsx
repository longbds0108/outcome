import { createContext, useContext, useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CATEGORIES, dateTime, inH, poolOf, until, usd, ago, type Market } from './data'
import { Icon } from './icons'
import { useNow, useStore } from './store'

/** The design frame element. Overlays and toasts render into it so they cover the frame, not the scrolling page. */
export const FrameCtx = createContext<HTMLElement | null>(null)

export const catOf = (id: string) => CATEGORIES.find((c) => c.id === id)!

/** 24-tick pool meter. Mint grows from the left, coral from the right. The labels always spell YES and NO. */
export function PoolMeter({ yes, no, large = false, caption = true }: { yes: number; no: number; large?: boolean; caption?: boolean }) {
  const N = 24
  const pool = yes + no
  const share = pool === 0 ? 0 : yes / pool
  let yTicks = pool === 0 ? 0 : Math.round(share * N)
  if (yes > 0) yTicks = Math.max(1, yTicks)
  if (no > 0) yTicks = Math.min(N - 1, yTicks)
  const pct = Math.round(share * 100)
  return (
    <div>
      <div className={`oc-meter ${large ? 'oc-meter--lg' : ''}`} role="img" aria-label={pool === 0 ? 'No USDC in the pool yet' : `Pool split by USDC: YES ${pct} percent, NO ${100 - pct} percent`}>
        {Array.from({ length: N }, (_, i) => (
          <i key={i} className={pool === 0 ? '' : i < yTicks ? 'y' : 'n'} />
        ))}
      </div>
      <div className="oc-meter-labels">
        <span className="y"><b>YES</b>{pool === 0 ? '—' : `${pct}%`}</span>
        <span className="n">{pool === 0 ? '—' : `${100 - pct}%`}<b style={{ marginLeft: 6, marginRight: 0 }}>NO</b></span>
      </div>
      {caption && <div className="oc-meter-cap">Share of USDC in the pool, not a probability.</div>}
    </div>
  )
}

export function StatusPill({ m }: { m: Market }) {
  if (m.status === 'open') return <span className="oc-status oc-status--open">Open</span>
  if (m.status === 'wait') return <span className="oc-status oc-status--wait">Awaiting result</span>
  if (m.outcome === 'yes') return <span className="oc-status oc-status--yes">Resolved YES</span>
  if (m.outcome === 'no') return <span className="oc-status oc-status--no">Resolved NO</span>
  return <span className="oc-status oc-status--void">Cancelled</span>
}

export function DemoTag({ children = 'Demo data' }: { children?: ReactNode }) {
  return <span className="oc-demo">{children}</span>
}

export function Countdown({ ts }: { ts: number }) {
  const now = useNow()
  return <span className="oc-data">{until(ts, now)}</span>
}

function StatusRow({ m }: { m: Market }) {
  if (m.status === 'wait')
    return (
      <div className="oc-result oc-result--wait">
        <span><Icon name="clock" size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />Orders closed</span>
        <span className="oc-data" style={{ fontSize: 13 }}>
          {m.announceInH !== undefined ? `Result expected ${dateTime(inH(m.announceInH))}` : 'No announcement time yet'}
        </span>
      </div>
    )
  if (m.status === 'resolved')
    return (
      <div className={`oc-result oc-result--${m.outcome === 'void' ? 'void' : m.outcome}`}>
        <span><Icon name={m.outcome === 'void' ? 'info' : m.outcome === 'yes' ? 'yes' : 'no'} size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
          {m.outcome === 'void' ? 'Cancelled, stakes refundable' : `Resolved ${m.outcome!.toUpperCase()}`}
        </span>
        <span className="oc-data" style={{ fontSize: 13 }}>{ago(m.closesInH)}</span>
      </div>
    )
  return null
}

/** The Outcome market card ("question flag"): category, status, question, pool meter, pool size, close time. */
export function MarketCard({ m, lead = false, active = false, onOpen, onQuick }: { m: Market; lead?: boolean; active?: boolean; onOpen: () => void; onQuick?: () => void }) {
  const c = catOf(m.category)
  const pool = poolOf(m)
  return (
    <article className={`oc-card ${lead ? 'oc-card--lead' : ''}`} data-active={active} onClick={onOpen}>
      <div className="oc-card__head">
        <span className="oc-tag"><Icon name={c.icon} size={16} />{c.label}</span>
        <StatusPill m={m} />
      </div>
      <h3 className="oc-card__q">
        <button style={{ textAlign: 'left', font: 'inherit', letterSpacing: 'inherit', color: 'inherit' }} onClick={(e) => { e.stopPropagation(); onOpen() }}>{m.question}</button>
      </h3>
      <StatusRow m={m} />
      {pool > 0 ? <PoolMeter yes={m.yes} no={m.no} large={lead} /> : <div className="oc-result oc-result--void">No USDC in the pool yet. Your order sets the first split.</div>}
      <div className="oc-card__foot">
        <span><Icon name="pool" size={15} style={{ verticalAlign: '-3px', marginRight: 6 }} />Pool <span className="oc-data">{usd(pool, 0)} USDC</span></span>
        {m.status === 'open' ? <span><Icon name="clock" size={15} style={{ verticalAlign: '-3px', marginRight: 6 }} />Closes in <Countdown ts={inH(m.closesInH)} /></span> : <span>Closed {dateTime(inH(m.closesInH))}</span>}
      </div>
      {onQuick && (
        <button className="oc-btn oc-btn--ghost oc-btn--sm oc-card__quick" onClick={(e) => { e.stopPropagation(); onQuick() }} aria-label={`Quick view: ${m.question}`}>
          <Icon name="bolt" size={16} /> Quick view
        </button>
      )}
    </article>
  )
}

/** Overlay primitive: bottom sheet on mobile, centred modal or right drawer on desktop. */
export function Overlay({ kind = 'modal', title, onClose, children, footer }: { kind?: 'modal' | 'drawer'; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const host = useContext(FrameCtx)
  if (!host) return null
  return createPortal(
    <div className={`oc-scrim oc-scrim--${kind}`} onClick={onClose}>
      <section className="oc-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="oc-sheet__grip" />
        <div className="oc-sheet__head">
          <h2 className="oc-display oc-h3" style={{ margin: 0 }}>{title}</h2>
          <button className="oc-icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        {children}
        {footer}
      </section>
    </div>,
    host,
  )
}

export function Toasts() {
  const { toasts } = useStore()
  const host = useContext(FrameCtx)
  if (!host) return null
  return createPortal(
    <div className="oc-toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="oc-toast">
          <Icon name={t.tone === 'err' ? 'warn' : t.tone === 'ok' ? 'yes' : 'info'} size={18} style={{ color: t.tone === 'err' ? 'var(--oc-no)' : t.tone === 'ok' ? 'var(--oc-yes)' : 'var(--oc-cyan)' }} />
          {t.text}
        </div>
      ))}
    </div>,
    host,
  )
}

export function SectionHead({ title, action, kicker }: { title: string; action?: ReactNode; kicker?: string }) {
  return (
    <div className="oc-sec-head">
      <div>
        {kicker && <div className="oc-eyebrow" style={{ marginBottom: 6 }}>{kicker}</div>}
        <h2 className="oc-display oc-h2" style={{ margin: 0 }}>{title}</h2>
      </div>
      {action}
    </div>
  )
}
