import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '@/components/icons'
import { phaseOf, resultOf, Status, type Market } from '@/contracts/types'
import { explorerTx, FACTORY_ADDRESS } from '@/config/network'
import { formatDuration } from '@/lib/format'
import { useNow } from '@/hooks/useNow'
import type { TxState } from '@/hooks/useTx'

const TICKS = 24

/** 24-tick pool meter. Mint grows from the left, coral from the right. The labels always spell YES and NO. */
export function PoolMeter({ yes, no, large = false, caption = true }: { yes: bigint; no: bigint; large?: boolean; caption?: boolean }) {
  const pool = yes + no
  // Basis points keep the bigint math exact before turning it into ticks and a percentage.
  const bp = pool === 0n ? 0 : Number((yes * 10_000n) / pool)
  let yTicks = pool === 0n ? 0 : Math.round((bp / 10_000) * TICKS)
  if (yes > 0n) yTicks = Math.max(1, yTicks)
  if (no > 0n) yTicks = Math.min(TICKS - 1, yTicks)
  const pct = Math.round(bp / 100)
  return (
    <div>
      <div className={`oc-meter ${large ? 'oc-meter--lg' : ''}`} role="img" aria-label={pool === 0n ? 'No USDC in the pool yet' : `Pool split by USDC: YES ${pct} percent, NO ${100 - pct} percent`}>
        {Array.from({ length: TICKS }, (_, i) => (
          <i key={i} className={pool === 0n ? '' : i < yTicks ? 'y' : 'n'} />
        ))}
      </div>
      <div className="oc-meter-labels">
        <span className="y"><b>YES</b>{pool === 0n ? '—' : `${pct}%`}</span>
        <span className="n">{pool === 0n ? '—' : `${100 - pct}%`}<b style={{ marginLeft: 6, marginRight: 0 }}>NO</b></span>
      </div>
      {caption && <div className="oc-meter-cap">Share of USDC in the pool, not a probability.</div>}
    </div>
  )
}

export function StatusPill({ m }: { m: Market }) {
  const now = useNow()
  const phase = phaseOf(m, now)
  if (phase === 'open') return <span className="oc-status oc-status--open">Open</span>
  if (phase === 'wait') return <span className="oc-status oc-status--wait">{m.status === Status.Proposed ? 'Result proposed' : 'Awaiting result'}</span>
  const r = resultOf(m)
  if (r === 'yes') return <span className="oc-status oc-status--yes">Resolved YES</span>
  if (r === 'no') return <span className="oc-status oc-status--no">Resolved NO</span>
  if (m.status === Status.Expired) return <span className="oc-status oc-status--void">Expired</span>
  if (m.status === Status.Cancelled) return <span className="oc-status oc-status--void">Cancelled</span>
  return <span className="oc-status oc-status--void">Refunded</span>
}

/** Live countdown to a unix time in seconds, on the chain-anchored clock. */
export function Countdown({ ts }: { ts: number }) {
  const now = useNow()
  return <span className="oc-data">{ts > now ? formatDuration(ts - now) : 'now'}</span>
}

/** Overlay primitive: bottom sheet on mobile, centred modal or right drawer on desktop. Esc and the scrim close it. */
export function Overlay({ kind = 'modal', title, onClose, children }: { kind?: 'modal' | 'drawer'; title: string; onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current()
    const prevOverflow = document.body.style.overflow
    const prevFocus = document.activeElement as HTMLElement | null
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    panel.current?.focus()
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
      prevFocus?.focus?.()
    }
  }, [])
  return createPortal(
    <div className={`oc-scrim oc-scrim--${kind}`} onClick={onClose}>
      <section ref={panel} tabIndex={-1} className="oc-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} style={{ outline: 'none' }}>
        <div className="oc-sheet__grip" />
        <div className="oc-sheet__head">
          <h2 className="oc-display oc-h3" style={{ margin: 0 }}>{title}</h2>
          <button className="oc-icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        {children}
      </section>
    </div>,
    document.body,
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

export function PageTitle({ kicker, title, children }: { kicker?: string; title: string; children?: ReactNode }) {
  return (
    <div>
      {kicker && <div className="oc-eyebrow" style={{ marginBottom: 8 }}>{kicker}</div>}
      <h1 className="oc-display oc-h1" style={{ margin: 0, textWrap: 'balance' }}>{title}</h1>
      {children && <p className="oc-muted" style={{ margin: '12px 0 0', maxWidth: 620 }}>{children}</p>}
    </div>
  )
}

export function EmptyState({ icon = 'info', title, children, action }: { icon?: Parameters<typeof Icon>[0]['name']; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="oc-empty">
      <Icon name={icon} size={28} />
      <b style={{ color: 'var(--oc-ivory)', fontSize: 18 }}>{title}</b>
      {children && <span className="oc-small" style={{ maxWidth: 460 }}>{children}</span>}
      {action && <div style={{ marginTop: 8 }}>{action}</div>}
    </div>
  )
}

export function Skeleton({ height, style }: { height: number; style?: React.CSSProperties }) {
  return <div className="oc-skel" style={{ height, ...style }} aria-hidden />
}

/** Shown when no factory address is configured, so nothing can be read from chain. */
export function NotDeployed() {
  if (FACTORY_ADDRESS) return null
  return (
    <EmptyState icon="warn" title="No market contract configured">
      Set VITE_FACTORY_ADDRESS in .env to the deployed factory and restart the dev server. Every market is read straight from the contract.
    </EmptyState>
  )
}

export function TxLink({ hash, label = 'View on explorer' }: { hash: string; label?: string }) {
  return (
    <a className="oc-link oc-small" href={explorerTx(hash)} target="_blank" rel="noreferrer">
      {label} <Icon name="external" size={14} style={{ verticalAlign: '-2px' }} />
    </a>
  )
}

/** Compact transaction status for secondary actions (claims, admin). Main money flows use full-panel states instead. */
export function TxStatus({ state, onRecheck, onDismiss }: { state: TxState; onRecheck?: () => void; onDismiss?: () => void }) {
  if (state.phase === 'idle') return null
  if (state.phase === 'signing' || state.phase === 'confirming') {
    const step = state.step && state.step.total > 1 ? ` (step ${state.step.index + 1} of ${state.step.total})` : ''
    return (
      <div className="oc-alert oc-alert--info" role="status">
        <Icon name="spinner" size={18} className="oc-spin" />
        <span>{state.phase === 'signing' ? `Confirm in your wallet or with your passkey${step}.` : 'Confirming on Arc.'} {state.hash && <TxLink hash={state.hash} />}</span>
      </div>
    )
  }
  if (state.phase === 'success') {
    return (
      <div className="oc-alert" style={{ background: 'var(--oc-yes-soft)', color: 'var(--oc-yes)' }} role="status">
        <Icon name="yes" size={18} />
        <span style={{ flex: 1 }}>Confirmed on Arc. {state.hash && <TxLink hash={state.hash} />}</span>
        {onDismiss && <button className="oc-small" onClick={onDismiss} aria-label="Dismiss"><Icon name="close" size={16} /></button>}
      </div>
    )
  }
  if (state.phase === 'rejected') {
    return (
      <div className="oc-alert oc-alert--info" role="status">
        <Icon name="close" size={18} />
        <span style={{ flex: 1 }}>Request cancelled. Nothing was sent.</span>
        {onDismiss && <button className="oc-small" onClick={onDismiss} aria-label="Dismiss"><Icon name="close" size={16} /></button>}
      </div>
    )
  }
  return (
    <div className="oc-alert oc-alert--err" role="alert">
      <Icon name="warn" size={18} />
      <span style={{ flex: 1, display: 'grid', gap: 8 }}>
        <span>{state.error ?? 'Transaction failed.'}</span>
        {state.phase === 'unknown' && (
          <span className="oc-row">
            {state.hash && <TxLink hash={state.hash} />}
            {onRecheck && <button className="oc-btn oc-btn--ghost oc-btn--sm" onClick={onRecheck}>Check again</button>}
          </span>
        )}
      </span>
      {state.phase === 'error' && onDismiss && <button onClick={onDismiss} aria-label="Dismiss"><Icon name="close" size={16} /></button>}
    </div>
  )
}
