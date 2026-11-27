import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon, type IconName } from '@/components/icons'
import { categoryOf, phaseOf, resultOf, Side, Status, type Category, type Market } from '@/contracts/types'
import { explorerAddress, explorerTx, FACTORY_ADDRESS } from '@/config/network'
import { formatDuration, formatUsdc, shortAddress } from '@/lib/format'
import { useNow } from '@/hooks/useNow'
import type { TxState } from '@/hooks/useTx'

export const CATEGORY_ICON: Record<Category, IconName> = {
  Crypto: 'crypto',
  Economy: 'macro',
  Tech: 'tech',
  Climate: 'climate',
  Sports: 'sports',
  Politics: 'politics',
  Other: 'other',
}

/** Basis points of YES in the pool, exact in bigint. */
export const yesBp = (yes: bigint, no: bigint) => (yes + no === 0n ? 0 : Number((yes * 10_000n) / (yes + no)))

/**
 * Pool split: share of USDC on each side. Labelled "Pool split" so it is not read as a forecast or a payout.
 * YES is solid mint with a check, NO is striped coral with a cross, so it reads without colour.
 */
export function PoolSplit({ yes, no, large = false, head = true, amounts = false }: { yes: bigint; no: bigint; large?: boolean; head?: boolean; amounts?: boolean }) {
  const pool = yes + no
  const bp = yesBp(yes, no)
  const pct = Math.round(bp / 100)
  if (pool === 0n) {
    return (
      <div className={`oc-split ${large ? 'oc-split--lg' : ''}`}>
        {head && <div className="oc-split__head"><span className="oc-eyebrow">Pool split</span></div>}
        <div className="oc-split__bar" aria-hidden />
        <div className="oc-small oc-muted">No USDC in the pool yet.</div>
      </div>
    )
  }
  return (
    <div className={`oc-split ${large ? 'oc-split--lg' : ''}`}>
      {head && (
        <div className="oc-split__head">
          <span className="oc-eyebrow">Pool split</span>
          <span className="oc-xs oc-faint">Share of USDC, not odds</span>
        </div>
      )}
      <div className="oc-split__bar" role="img" aria-label={`Pool split: YES ${pct} percent, NO ${100 - pct} percent of USDC`}>
        {yes > 0n && <span className="oc-split__yes" style={{ flexBasis: `${bp / 100}%` }} />}
        {no > 0n && <span className="oc-split__no" style={{ flexBasis: `${100 - bp / 100}%` }} />}
      </div>
      <div className="oc-split__labels" aria-hidden>
        <span className="y"><Icon name="check" size={14} strokeWidth={2.4} /><b>YES</b> {pct}%{amounts && <em> · {formatUsdc(yes, 0)}</em>}</span>
        <span className="n">{amounts && <em>{formatUsdc(no, 0)} · </em>}{100 - pct}% <b>NO</b><Icon name="close" size={14} strokeWidth={2.4} /></span>
      </div>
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

export function SideTag({ side }: { side: number }) {
  const yes = side === Side.Yes
  return (
    <span className={`oc-side-tag oc-side-tag--${yes ? 'yes' : 'no'}`}>
      <Icon name={yes ? 'check' : 'close'} size={14} strokeWidth={2.4} />
      {yes ? 'YES' : 'NO'}
    </span>
  )
}

export function CategoryTag({ m }: { m: Market }) {
  const c = categoryOf(m)
  return <span className="oc-cat-tag"><Icon name={CATEGORY_ICON[c]} size={16} />{c}</span>
}

/** Live countdown to a unix time in seconds, on the chain-anchored clock. */
export function Countdown({ ts }: { ts: number }) {
  const now = useNow()
  return <span className="oc-num">{ts > now ? formatDuration(ts - now) : 'now'}</span>
}

/** Overlay primitive: bottom sheet on mobile, centred modal or right drawer on wider screens. Esc and the scrim close it. */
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
          <h2 className="oc-h3">{title}</h2>
          <button className="oc-icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        {children}
      </section>
    </div>,
    document.body,
  )
}

export function SectionHead({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="oc-sec-head">
      <div>
        <h2 className="oc-h2">{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
      {action}
    </div>
  )
}

export function PageHead({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="oc-between" style={{ alignItems: 'flex-end', flexWrap: 'wrap' }}>
      <div className="oc-page-head">
        <h1 className="oc-h1">{title}</h1>
        {children && <p>{children}</p>}
      </div>
      {action}
    </div>
  )
}

export function EmptyState({ icon = 'info', title, children, action }: { icon?: IconName; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="oc-empty">
      <Icon name={icon} size={28} />
      <b>{title}</b>
      {children && <span className="oc-small" style={{ maxWidth: 460 }}>{children}</span>}
      {action && <div style={{ marginTop: 8 }}>{action}</div>}
    </div>
  )
}

export function Skeleton({ height, width, line = false, style }: { height: number; width?: number | string; line?: boolean; style?: CSSProperties }) {
  return <div className={`oc-skel ${line ? 'oc-skel--line' : ''}`} style={{ height, width, ...style }} aria-hidden />
}

/** Placeholder with the same footprint as a market card. */
export function MarketCardSkeleton() {
  return (
    <div className="oc-card" aria-hidden>
      <div className="oc-card__head"><Skeleton line height={16} width={90} /><Skeleton line height={22} width={64} /></div>
      <div style={{ display: 'grid', gap: 8 }}><Skeleton line height={18} /><Skeleton line height={18} width="70%" /></div>
      <Skeleton line height={14} width="60%" />
      <div style={{ display: 'grid', gap: 8 }}><Skeleton line height={8} /><Skeleton line height={14} /></div>
      <div className="oc-card__actions"><Skeleton height={44} style={{ borderRadius: 12 }} /><Skeleton height={44} style={{ borderRadius: 12 }} /></div>
    </div>
  )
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
      {label} <Icon name="external" size={14} style={{ display: 'inline', verticalAlign: '-2px' }} />
    </a>
  )
}

export function AddressLink({ address }: { address: string }) {
  return <a className="oc-link oc-link--quiet oc-mono" href={explorerAddress(address)} target="_blank" rel="noreferrer">{shortAddress(address)}</a>
}

/** Compact status for secondary actions (claims, admin). Money flows use full-panel states instead. */
export function TxStatus({ state, onRecheck, onDismiss }: { state: TxState; onRecheck?: () => void; onDismiss?: () => void }) {
  if (state.phase === 'idle') return null
  const dismiss = onDismiss && <button className="oc-icon-btn" style={{ width: 32, height: 32, marginLeft: 'auto' }} onClick={onDismiss} aria-label="Dismiss"><Icon name="close" size={16} /></button>
  if (state.phase === 'signing' || state.phase === 'confirming') {
    const step = state.step && state.step.total > 1 ? ` (step ${state.step.index + 1} of ${state.step.total})` : ''
    return (
      <div className="oc-alert oc-alert--info" role="status">
        <Icon name="spinner" size={18} className="oc-spin" />
        <span>{state.phase === 'signing' ? `Confirm in your wallet${step}.` : 'Confirming on Arc…'} {state.hash && <TxLink hash={state.hash} />}</span>
      </div>
    )
  }
  if (state.phase === 'success') {
    return (
      <div className="oc-alert oc-alert--ok" role="status">
        <Icon name="yes" size={18} />
        <span style={{ display: 'grid', gap: 2 }}>Confirmed. {state.hash && <TxLink hash={state.hash} />}</span>
        {dismiss}
      </div>
    )
  }
  if (state.phase === 'rejected') {
    return (
      <div className="oc-alert oc-alert--info" role="status">
        <Icon name="close" size={18} />
        <span>Request cancelled in your wallet. Nothing was sent.</span>
        {dismiss}
      </div>
    )
  }
  return (
    <div className="oc-alert oc-alert--err" role="alert">
      <Icon name="warn" size={18} />
      <span style={{ display: 'grid', gap: 8 }}>
        <span>{state.error ?? 'Transaction failed.'}</span>
        {state.phase === 'unknown' && (
          <span className="oc-row">
            {state.hash && <TxLink hash={state.hash} />}
            {onRecheck && <button className="oc-btn oc-btn--ghost oc-btn--sm" onClick={onRecheck}>Check again</button>}
          </span>
        )}
      </span>
      {state.phase === 'error' && dismiss}
    </div>
  )
}

/** Small flat illustration for the featured market, keyed by category. No gradients, just shapes. */
export function TopicArt({ category }: { category: Category }) {
  const a = '#a89aff'
  const y = '#54d9a4'
  const n = '#ff879c'
  const line = '#2a3650'
  const grid = Array.from({ length: 13 }, (_, i) => <path key={i} d={`M${i * 30} 0V112`} stroke={line} strokeWidth="1" opacity="0.5" />)
  const art: Record<Category, ReactNode> = {
    Crypto: (
      <>
        <circle cx="300" cy="56" r="40" fill="none" stroke={a} strokeWidth="2" />
        <circle cx="300" cy="56" r="26" fill={a} opacity="0.16" />
        <path d="M292 40v32M300 40v32M288 46h16a6 6 0 0 1 0 12h-16m0 0h17a6 6 0 0 1 0 12h-17" fill="none" stroke={a} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M20 86 70 70l40 8 50-28 40 10 50-30" fill="none" stroke={y} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
    Economy: (
      <>
        {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={40 + i * 44} y={88 - (i % 3 + 1) * 16 - i * 4} width="26" height={(i % 3 + 1) * 16 + i * 4} rx="4" fill={i % 2 ? n : y} opacity="0.85" />)}
        <path d="M30 40c60 10 120-22 180-6s100 0 140-14" fill="none" stroke={a} strokeWidth="2.5" strokeLinecap="round" />
      </>
    ),
    Tech: (
      <>
        <rect x="250" y="22" width="68" height="68" rx="12" fill="none" stroke={a} strokeWidth="2" />
        <rect x="268" y="40" width="32" height="32" rx="6" fill={a} opacity="0.2" />
        {[0, 1, 2].map((i) => <path key={i} d={`M${262 + i * 22} 22v-12M${262 + i * 22} 90v12M250 ${34 + i * 22}h-14M318 ${34 + i * 22}h14`} stroke={a} strokeWidth="2" strokeLinecap="round" />)}
        <path d="M30 76h60l20-30h60" fill="none" stroke={y} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="170" cy="46" r="5" fill={y} />
      </>
    ),
    Climate: (
      <>
        <circle cx="300" cy="50" r="22" fill={a} opacity="0.25" stroke={a} strokeWidth="2" />
        <path d="M20 82c30-14 50 14 80 0s50 14 80 0 50 14 80 0 50 14 80 0" fill="none" stroke={y} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M20 96c30-14 50 14 80 0s50 14 80 0 50 14 80 0" fill="none" stroke={n} strokeWidth="2" strokeLinecap="round" opacity="0.8" />
      </>
    ),
    Sports: (
      <>
        <rect x="40" y="18" width="300" height="76" rx="10" fill="none" stroke={a} strokeWidth="2" />
        <path d="M190 18v76" stroke={a} strokeWidth="2" />
        <circle cx="190" cy="56" r="16" fill="none" stroke={a} strokeWidth="2" />
        <circle cx="120" cy="50" r="6" fill={y} />
        <circle cx="262" cy="64" r="6" fill={n} />
      </>
    ),
    Politics: (
      <>
        {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={230 + i * 20} y="40" width="10" height="48" rx="2" fill={a} opacity="0.7" />)}
        <path d="M222 40l64-22 64 22z" fill="none" stroke={a} strokeWidth="2" strokeLinejoin="round" />
        <rect x="40" y="70" width="70" height="12" rx="6" fill={y} />
        <rect x="40" y="50" width="110" height="12" rx="6" fill={n} opacity="0.85" />
      </>
    ),
    Other: (
      <>
        <circle cx="290" cy="56" r="30" fill="none" stroke={a} strokeWidth="2" />
        <path d="M60 56h120" stroke={y} strokeWidth="2.5" strokeLinecap="round" />
      </>
    ),
  }
  return (
    <svg viewBox="0 0 360 112" preserveAspectRatio="xMidYMid slice" aria-hidden>
      {grid}
      {art[category]}
    </svg>
  )
}
