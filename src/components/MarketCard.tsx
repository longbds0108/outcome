import { Link } from 'react-router-dom'
import { Icon } from '@/components/icons'
import { Countdown, PoolMeter, StatusPill } from '@/components/ui'
import { phaseOf, poolOf, resultOf, Side, Status, type Market } from '@/contracts/types'
import { formatDateTime, formatUsdc } from '@/lib/format'
import { useNow } from '@/hooks/useNow'

const ic = { verticalAlign: '-3px', marginRight: 6 } as const

/** Result strip for markets that no longer take orders. */
export function StatusRow({ m }: { m: Market }) {
  const now = useNow()
  const phase = phaseOf(m, now)
  if (phase === 'wait') {
    const proposed = m.status === Status.Proposed
    return (
      <div className="oc-result oc-result--wait">
        <span><Icon name="clock" size={16} style={ic} />{proposed ? `${m.proposedOutcome === Side.Yes ? 'YES' : 'NO'} proposed` : 'Orders closed'}</span>
        <span className="oc-data" style={{ fontSize: 13 }}>
          {proposed ? `Final after ${formatDateTime(m.proposedAt + m.challengeWindow)}` : `Result due by ${formatDateTime(m.resolveDeadline)}`}
        </span>
      </div>
    )
  }
  if (phase === 'resolved') {
    const r = resultOf(m)
    const text = r === 'yes' || r === 'no'
      ? `Resolved ${r.toUpperCase()}`
      : m.status === Status.Expired
        ? 'Not resolved in time, stakes refundable'
        : m.status === Status.Cancelled
          ? 'Cancelled, stakes refundable'
          : 'No winning stakes, everyone refunded'
    return (
      <div className={`oc-result oc-result--${r ?? 'void'}`}>
        <span><Icon name={r === 'yes' ? 'yes' : r === 'no' ? 'no' : 'info'} size={16} style={ic} />{text}</span>
      </div>
    )
  }
  return null
}

/** The Outcome market card ("question flag"): status, question, pool meter, pool size, close time. */
export default function MarketCard({ m, lead = false, active = false, onQuick }: { m: Market; lead?: boolean; active?: boolean; onQuick?: () => void }) {
  const now = useNow()
  const pool = poolOf(m)
  const open = phaseOf(m, now) === 'open'
  return (
    <article className={`oc-card ${lead ? 'oc-card--lead' : ''}`} data-active={active}>
      <div className="oc-card__head">
        <span className="oc-tag"><Icon name="pool" size={16} />Arc · USDC</span>
        <StatusPill m={m} />
      </div>
      <h3 className="oc-card__q"><Link to={`/markets/${m.address}`}>{m.question}</Link></h3>
      <StatusRow m={m} />
      {pool > 0n ? <PoolMeter yes={m.totalYes} no={m.totalNo} large={lead} /> : <div className="oc-result oc-result--void">No USDC in the pool yet.{open && ' Your order sets the first split.'}</div>}
      <div className="oc-card__foot">
        <span><Icon name="pool" size={15} style={ic} />Pool <span className="oc-data">{formatUsdc(pool, 2)} USDC</span></span>
        {open ? <span><Icon name="clock" size={15} style={ic} />Closes in <Countdown ts={m.closeTime} /></span> : <span>Closed {formatDateTime(m.closeTime)}</span>}
      </div>
      {onQuick && (
        <button className="oc-btn oc-btn--ghost oc-btn--sm oc-card__quick" onClick={onQuick} aria-label={`Quick view: ${m.question}`}>
          <Icon name="bolt" size={16} /> Quick view
        </button>
      )}
    </article>
  )
}
