import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { isAddress } from 'viem'
import { Icon } from '@/components/icons'
import OrderPanel from '@/components/OrderPanel'
import PositionCard, { hasStake } from '@/components/PositionCard'
import Timeline from '@/components/Timeline'
import { Countdown, EmptyState, Overlay, PoolMeter, Skeleton, StatusPill } from '@/components/ui'
import { useMarket, usePosition } from '@/hooks/useMarkets'
import { DESKTOP, useMediaQuery } from '@/hooks/useMediaQuery'
import { useNow } from '@/hooks/useNow'
import { useOrderDraft } from '@/order/draft'
import { useActiveWallet } from '@/wallet/ActiveWallet'
import { phaseOf, poolOf, resultOf, type Market } from '@/contracts/types'
import { explorerAddress } from '@/config/network'
import { formatDateTime, formatDuration, formatUsdc, parseUsdcInput, shortAddress } from '@/lib/format'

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
  const [sheet, setSheet] = useState(false)

  if (!address || isError) {
    return (
      <EmptyState icon="search" title="Market not found" action={<Link to="/markets" className="oc-btn oc-btn--ghost oc-btn--sm">Back to markets</Link>}>
        The address is not valid or no market exists there on Arc Testnet.
      </EmptyState>
    )
  }
  if (isLoading || !m) {
    return (
      <div className="oc-detail">
        <Skeleton height={420} />
        {desktop && <Skeleton height={420} />}
      </div>
    )
  }

  const phase = phaseOf(m, now)
  const open = phase === 'open'
  const draft = draftFor(m.address)
  const drafted = Boolean(draft.side && parseUsdcInput(draft.amount) !== undefined)
  const cta = open ? (drafted ? 'Continue order' : 'Place order') : phase === 'wait' ? 'Market status' : resultOf(m) === 'void' ? 'View refund' : 'View result'
  const mine = hasStake(position) ? position : undefined

  return (
    <div className="oc-stack">
      <Link to="/markets" className="oc-crumb"><Icon name="back" size={16} /> Markets</Link>
      <div className="oc-detail">
        <div className="oc-stack">
          <div className="oc-row">
            <span className="oc-tag"><Icon name="pool" size={16} />Arc · USDC</span>
            <StatusPill m={m} />
          </div>
          <h1 className="oc-display oc-h1" style={{ margin: 0, textWrap: 'balance' }}>{m.question}</h1>

          <div className="oc-facts">
            <div><span className="oc-eyebrow">{open ? 'Orders close in' : 'Orders closed'}</span><b>{open ? <Countdown ts={m.closeTime} /> : formatDateTime(m.closeTime).split(',')[0]}</b></div>
            <div><span className="oc-eyebrow">Pool</span><b>{formatUsdc(poolOf(m), 2)} USDC</b></div>
            <div><span className="oc-eyebrow">Min order</span><b>{formatUsdc(m.minStake, 6)} USDC</b></div>
          </div>

          <div className="oc-label-block">
            <div className="oc-eyebrow">Pool split by USDC</div>
            {poolOf(m) > 0n ? <PoolMeter yes={m.totalYes} no={m.totalNo} large caption={false} /> : <div className="oc-small oc-muted">No USDC in the pool yet.</div>}
            <div className="oc-note">
              YES {formatUsdc(m.totalYes, 2)} USDC · NO {formatUsdc(m.totalNo, 2)} USDC. This is the share of money on each side, not a forecast. {open ? 'It moves as people order until the market closes.' : 'This was the final split when orders closed.'}
            </div>
          </div>

          {mine && <PositionCard m={m} p={mine} link={false} />}

          <section className="oc-stack">
            <h2 className="oc-display oc-h3" style={{ margin: 0 }}>Rules</h2>
            <div className="oc-prose">{m.rules.split('\n').filter((l) => l.trim()).map((r, i) => <p key={i}>{r}</p>)}</div>
          </section>

          <section className="oc-stack">
            <h2 className="oc-display oc-h3" style={{ margin: 0 }}>Resolution source</h2>
            <Source m={m} />
          </section>

          <section className="oc-stack">
            <h2 className="oc-display oc-h3" style={{ margin: 0 }}>Timeline</h2>
            <Timeline m={m} />
          </section>
        </div>

        {desktop && (
          <aside className="oc-detail__aside">
            <div className="oc-surface oc-pad"><OrderPanel m={m} position={position} /></div>
          </aside>
        )}
      </div>

      {!desktop && (
        <>
          <div className="oc-mobile-cta">
            <button className="oc-btn oc-btn--primary oc-btn--lg oc-btn--block" onClick={() => setSheet(true)}>{cta}</button>
          </div>
          {sheet && (
            <Overlay kind="modal" title={open ? 'Place order' : 'Market status'} onClose={() => setSheet(false)}>
              <OrderPanel m={m} position={position} onDone={() => setSheet(false)} />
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
        <Icon name="receipt" size={20} style={{ color: 'var(--oc-cyan)', flex: 'none', marginTop: 2 }} />
        {m.source ? (
          isUrl(m.source) ? <a className="oc-link" href={m.source} target="_blank" rel="noreferrer noopener">{m.source}</a> : <b>{m.source}</b>
        ) : (
          <span className="oc-muted">No source was named. Read the rules for how the result is decided.</span>
        )}
      </div>
      <div className="oc-note">
        A resolver proposes the result with evidence. After a review window of {formatDuration(m.challengeWindow)}, a separate finalizer confirms it. If no result is confirmed by the deadline, or the market is cancelled, every stake is refunded.
      </div>
      <dl className="oc-rows">
        {roles.map(([label, addr]) => (
          <div key={label}><dt>{label}</dt><dd><a className="oc-link oc-link--quiet" href={explorerAddress(addr)} target="_blank" rel="noreferrer">{shortAddress(addr)}</a></dd></div>
        ))}
        <div><dt>Market contract</dt><dd><a className="oc-link oc-link--quiet" href={explorerAddress(m.address)} target="_blank" rel="noreferrer">{shortAddress(m.address)}</a></dd></div>
        <div><dt>Rules hash</dt><dd title={m.rulesHash}>{m.rulesHash.slice(0, 10)}…{m.rulesHash.slice(-6)}</dd></div>
      </dl>
      <div className="oc-note">Rules, times and roles are locked when the market is created and cannot be edited.</div>
    </div>
  )
}
