import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '@/components/icons'
import { CategoryTag, Countdown, PoolSplit, StatusPill, TopicArt } from '@/components/ui'
import { categoryOf, phaseOf, poolOf, resultOf, Side, Status, type Market } from '@/contracts/types'
import { formatCloseTime, formatShortDate, formatUsdc } from '@/lib/format'
import { useNow } from '@/hooks/useNow'
import { useOrderDraft, type DraftSide } from '@/order/draft'

/** Opens the market with a side already chosen. The side can still be changed before review. */
export function usePickSide(m: Market) {
  const navigate = useNavigate()
  const { draftFor, update } = useOrderDraft()
  return (side: DraftSide) => {
    const d = draftFor(m.address)
    update(m.address, { side, step: 'edit', amount: d.amount })
    navigate(`/markets/${m.address}`, { state: { pick: true } })
  }
}

/** Where the Yes/No buttons sit on an open card, closed markets explain why they are read-only. */
export function CardAction({ m }: { m: Market }) {
  const now = useNow()
  const phase = phaseOf(m, now)
  const pick = usePickSide(m)
  if (phase === 'open') {
    return (
      <div className="oc-card__actions">
        <button className="oc-btn oc-btn--yes" onClick={() => pick(Side.Yes)} aria-label={`Yes: ${m.question}`}>
          <Icon name="check" size={18} strokeWidth={2.2} />Yes
        </button>
        <button className="oc-btn oc-btn--no" onClick={() => pick(Side.No)} aria-label={`No: ${m.question}`}>
          <Icon name="close" size={18} strokeWidth={2.2} />No
        </button>
      </div>
    )
  }
  if (phase === 'wait') {
    const proposed = m.status === Status.Proposed
    return (
      <div className="oc-card__state oc-card__state--wait">
        <Icon name="clock" size={18} />
        <span>
          {proposed ? `${m.proposedOutcome === Side.Yes ? 'YES' : 'NO'} proposed, in review` : 'Orders closed'}
          <small>{proposed ? `Final after ${formatCloseTime(m.proposedAt + m.challengeWindow, false)}` : `Result due by ${formatCloseTime(m.resolveDeadline, false)}`}</small>
        </span>
      </div>
    )
  }
  const r = resultOf(m)
  if (r === 'yes' || r === 'no') {
    return (
      <div className={`oc-card__state oc-card__state--${r}`}>
        <Icon name={r === 'yes' ? 'yes' : 'no'} size={18} />
        <span>Final result: <b>{r.toUpperCase()}</b><small>Winners can claim from My positions</small></span>
      </div>
    )
  }
  return (
    <div className="oc-card__state oc-card__state--void">
      <Icon name="info" size={18} />
      <span>{m.status === Status.Cancelled ? 'Cancelled' : m.status === Status.Expired ? 'Not resolved in time' : 'No winning stakes'}<small>Every stake is refundable</small></span>
    </div>
  )
}

/** Standard market card: static border, question first, then time, pool and the action area. */
export default function MarketCard({ m }: { m: Market }) {
  const now = useNow()
  const open = phaseOf(m, now) === 'open'
  return (
    <article className="oc-card">
      <div className="oc-card__head">
        <CategoryTag m={m} />
        <StatusPill m={m} />
      </div>
      <h3 className="oc-card__q"><Link to={`/markets/${m.address}`}>{m.question}</Link></h3>
      <div className="oc-card__meta">
        <span><Icon name="clock" size={15} />{open ? <>Closes in <b><Countdown ts={m.closeTime} /></b></> : <>Closed <b>{formatShortDate(m.closeTime)}</b></>}</span>
        <span><Icon name="pool" size={15} />Pool <b>{formatUsdc(poolOf(m), 0)} USDC</b></span>
      </div>
      <PoolSplit yes={m.totalYes} no={m.totalNo} head={false} />
      <CardAction m={m} />
    </article>
  )
}

/** Should the running light play? Needs masks, registered custom properties and motion allowed. */
function canRunLight(): boolean {
  if (typeof window === 'undefined' || !window.CSS?.supports) return false
  const mask = CSS.supports('mask-composite', 'exclude') || CSS.supports('-webkit-mask-composite', 'xor')
  const prop = 'registerProperty' in CSS
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  return mask && prop && !calm
}

/**
 * Featured market on Home. A short violet light runs once around the border when the card comes into view,
 * and once more on hover with a fine pointer. Falls back to the static border.
 */
export function FeaturedMarket({ m }: { m: Market }) {
  const now = useNow()
  const ref = useRef<HTMLElement>(null)
  const [run, setRun] = useState<'a' | 'b' | undefined>()
  const supported = useRef(false)

  useEffect(() => {
    supported.current = canRunLight()
    const el = ref.current
    if (!supported.current || !el || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setRun('a')
          io.disconnect()
        }
      },
      { threshold: 0.4 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const onEnter = (e: PointerEvent) => {
    if (!supported.current || e.pointerType !== 'mouse') return
    setRun((r) => (r === 'a' ? 'b' : 'a'))
  }

  const open = phaseOf(m, now) === 'open'
  return (
    <article ref={ref} className="oc-featured" data-run={run} onPointerEnter={onEnter}>
      <div className="oc-featured__art"><TopicArt category={categoryOf(m)} /></div>
      <div className="oc-card__head">
        <CategoryTag m={m} />
        <StatusPill m={m} />
      </div>
      <h2 className="oc-featured__q"><Link to={`/markets/${m.address}`}>{m.question}</Link></h2>
      <div className="oc-card__meta">
        <span><Icon name="clock" size={15} />{open ? <>Closes in <b><Countdown ts={m.closeTime} /></b></> : <>Closed <b>{formatShortDate(m.closeTime)}</b></>}</span>
        <span><Icon name="pool" size={15} />Pool <b>{formatUsdc(poolOf(m), 0)} USDC</b></span>
      </div>
      <PoolSplit yes={m.totalYes} no={m.totalNo} large amounts />
      <CardAction m={m} />
    </article>
  )
}
