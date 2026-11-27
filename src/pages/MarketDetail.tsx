import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { isAddress } from 'viem'
import { Icon } from '@/components/icons'
import OrderPanel from '@/components/OrderPanel'
import { YourPosition, hasStake } from '@/components/PositionCard'
import Timeline from '@/components/Timeline'
import { AddressLink, CategoryTag, Countdown, EmptyState, Overlay, PoolSplit, Skeleton, StatusPill, yesBp } from '@/components/ui'
import { useMarket, usePosition } from '@/hooks/useMarkets'
import { DESKTOP, useMediaQuery } from '@/hooks/useMediaQuery'
import { useNow } from '@/hooks/useNow'
import { useOrderDraft } from '@/order/draft'
import { useActiveWallet } from '@/wallet/ActiveWallet'
import { phaseOf, poolOf, resultOf, Side, type Market } from '@/contracts/types'
import { formatCloseTime, formatDuration, formatUsdc, parseUsdcInput } from '@/lib/format'

const isUrl = (v: string) => /^https?:\/\//.test(v)

export default function MarketDetail() {
  const { id } = useParams()
  const address = id && isAddress(id) ? id : undefined
  const { data: m, isLoading, isError } = useMarket(address)
  const wallet = useActiveWallet()
  const { data: position } = usePosition(address, wallet.address)
  const desktop = useMediaQuery(DESKTOP)
  const now = useNow()
  const { draftFor } = useOrderDraft()
  const location = useLocation()
  const navigate = useNavigate()
  const [sheet, setSheet] = useState(false)

  // Arriving from a Yes/No button on a card: open the order sheet on mobile with that side chosen.
  useEffect(() => {
    if ((location.state as { pick?: boolean } | null)?.pick) {
      if (!desktop) setSheet(true)
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [location.state, location.pathname, desktop, navigate])

  if (!address || isError) {
    return (
      <EmptyState icon="search" title="Market not found" action={<Link to="/markets" className="oc-btn oc-btn--secondary">Back to markets</Link>}>
        The address is not valid, or no market exists there.
      </EmptyState>
    )
  }
  if (isLoading || !m) {
    return (
      <div className="oc-detail" aria-busy>
        <div className="oc-detail__main">
          <Skeleton line height={20} width={120} />
          <Skeleton line height={36} />
          <Skeleton height={84} />
          <Skeleton height={120} />
          <Skeleton height={200} />
        </div>
        {desktop && <Skeleton height={560} />}
      </div>
    )
  }

  const phase = phaseOf(m, now)
  const open = phase === 'open'
  const draft = draftFor(m.address)
  const draftAmount = parseUsdcInput(draft.amount)
  const mine = hasStake(position) ? position : undefined
  const r = resultOf(m)
  const pct = Math.round(yesBp(m.totalYes, m.totalNo) / 100)

  const cta = open ? (draft.side ? 'Continue' : 'Take a position') : phase === 'wait' ? 'View status' : r === 'void' ? 'View refund' : 'View result'
  const ctaInfo = open
    ? draft.side
      ? <><span>Your pick</span><b>{draft.side === Side.Yes ? 'YES' : 'NO'}{draftAmount !== undefined ? ` · ${formatUsdc(draftAmount, 2, true)} USDC` : ''}</b></>
      : <><span>Closes in <Countdown ts={m.closeTime} /></span><b>{poolOf(m) > 0n ? `YES ${pct}% · NO ${100 - pct}%` : 'No USDC yet'}</b></>
    : <><span>{phase === 'wait' ? 'Orders closed' : 'Final result'}</span><b>{phase === 'wait' ? 'Awaiting result' : r === 'void' ? 'Refunded' : `${r?.toUpperCase()} won`}</b></>

  return (
    <div className="oc-stack">
      <Link to="/markets" className="oc-crumb"><Icon name="back" size={16} />Markets</Link>
      <div className="oc-detail">
        <div className="oc-detail__main">
          <div className="oc-detail__title">
            <div className="oc-row" style={{ justifyContent: 'space-between' }}><CategoryTag m={m} /><StatusPill m={m} /></div>
            <h1 className="oc-h1">{m.question}</h1>
          </div>

          <div className="oc-facts">
            <div>
              <span className="oc-eyebrow">{open ? 'Orders close' : 'Orders closed'}</span>
              <b>{formatCloseTime(m.closeTime)}</b>
              <small>{open ? <>in <Countdown ts={m.closeTime} /></> : 'No new positions'}</small>
            </div>
            <div><span className="oc-eyebrow">Pool</span><b>{formatUsdc(poolOf(m), 2)}</b><small>USDC</small></div>
            <div><span className="oc-eyebrow">Min stake</span><b>{formatUsdc(m.minStake, 6)}</b><small>USDC</small></div>
          </div>

          {phase === 'resolved' && (
            <div className={`oc-result oc-result--${r === 'yes' || r === 'no' ? r : 'void'}`}>
              <Icon name={r === 'yes' ? 'yes' : r === 'no' ? 'no' : 'info'} size={26} />
              <span>
                <small style={{ color: 'inherit', opacity: 0.85 }}>Final result</small>
                <b>{r === 'yes' || r === 'no' ? `${r.toUpperCase()} won` : 'Every stake refunded'}</b>
              </span>
            </div>
          )}

          <section className="oc-label-block">
            <PoolSplit yes={m.totalYes} no={m.totalNo} large amounts />
            <p className="oc-note">
              How the {formatUsdc(poolOf(m), 0)} USDC in this pool is split between YES and NO. It is not a probability and not your payout.{' '}
              {open ? 'It moves as people join until orders close.' : 'This was the split when orders closed.'}
            </p>
          </section>

          {mine && (open || !desktop) && <YourPosition m={m} p={mine} />}

          <section className="oc-sec" id="rules">
            <h2 className="oc-h3">Resolution rules</h2>
            <div className="oc-prose">{m.rules.split('\n').filter((l) => l.trim()).map((line, i) => <p key={i}>{line}</p>)}</div>
          </section>

          <section className="oc-sec">
            <h2 className="oc-h3">Resolution source</h2>
            <Source m={m} />
          </section>

          <section className="oc-sec">
            <h2 className="oc-h3">Timeline</h2>
            <Timeline m={m} />
          </section>
        </div>

        {desktop && (
          <aside className="oc-detail__aside" aria-label={open ? 'Take a position' : 'Market status'}>
            <div className="oc-surface oc-pad"><OrderPanel m={m} position={position} /></div>
          </aside>
        )}
      </div>

      {!desktop && (
        <>
          <div className="oc-mobile-cta">
            <div className="oc-mobile-cta__info">{ctaInfo}</div>
            <button className="oc-btn oc-btn--primary oc-btn--lg" onClick={() => setSheet(true)}>{cta}</button>
          </div>
          {sheet && (
            <Overlay kind="modal" title={open ? 'Take a position' : 'Market status'} onClose={() => setSheet(false)}>
              <div className="oc-stack">
                {!open && <p className="oc-small oc-muted" style={{ margin: 0 }}>{m.question}</p>}
                <OrderPanel m={m} position={position} onDone={() => setSheet(false)} inSheet />
                <a className="oc-link oc-small" href="#rules" onClick={() => setSheet(false)} style={{ justifySelf: 'center' }}>Read the resolution rules</a>
              </div>
            </Overlay>
          )}
        </>
      )}
    </div>
  )
}

function Source({ m }: { m: Market }) {
  const roles: [string, string][] = [
    ['Resolver (proposes)', m.resolver],
    ['Finalizer (confirms)', m.finalizer],
    ['Admin (can cancel)', m.admin],
  ]
  return (
    <div className="oc-label-block">
      <div className="oc-row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
        <Icon name="receipt" size={20} style={{ color: 'var(--color-accent)', flex: 'none', marginTop: 2 }} />
        {m.source ? (
          isUrl(m.source) ? <a className="oc-link" href={m.source} target="_blank" rel="noreferrer noopener">{m.source}</a> : <b>{m.source}</b>
        ) : (
          <span className="oc-muted">No source was named. Read the rules for how the result is decided.</span>
        )}
      </div>
      <p className="oc-note">
        A resolver proposes the result with evidence. After a review window of {formatDuration(m.challengeWindow)}, a separate finalizer confirms it. If no result is confirmed by the deadline, or the market is cancelled, every stake is refunded.
      </p>
      <dl className="oc-rows">
        {roles.map(([label, addr]) => (
          <div key={label}><dt>{label}</dt><dd><AddressLink address={addr} /></dd></div>
        ))}
        <div><dt>Market contract</dt><dd><AddressLink address={m.address} /></dd></div>
        <div><dt>Rules hash</dt><dd className="oc-mono" title={m.rulesHash}>{m.rulesHash.slice(0, 10)}…{m.rulesHash.slice(-6)}</dd></div>
      </dl>
      <p className="oc-note">Rules, times and roles are fixed when the market is created and cannot be edited.</p>
    </div>
  )
}
