import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '@/components/icons'
import MarketCard from '@/components/MarketCard'
import { Countdown, EmptyState, NotDeployed, Overlay, PageTitle, PoolMeter, Skeleton, StatusPill } from '@/components/ui'
import { useMarkets } from '@/hooks/useMarkets'
import { useNow } from '@/hooks/useNow'
import { useOrderDraft } from '@/order/draft'
import { phaseOf, poolOf, Side, type Market, type Phase } from '@/contracts/types'
import { formatDateTime, formatUsdc } from '@/lib/format'

const TABS: { id: Phase; label: string }[] = [
  { id: 'open', label: 'Open' },
  { id: 'wait', label: 'Awaiting result' },
  { id: 'resolved', label: 'Resolved' },
]

export default function Markets() {
  const { data: markets, isLoading, isError, refetch } = useMarkets()
  const now = useNow()
  const [tab, setTab] = useState<Phase>('open')
  const [q, setQ] = useState('')
  const [quick, setQuick] = useState<Market | null>(null)

  const counts = useMemo(() => {
    const c: Record<Phase, number> = { open: 0, wait: 0, resolved: 0 }
    for (const m of markets ?? []) c[phaseOf(m, now)]++
    return c
  }, [markets, now])
  const term = q.trim().toLowerCase()
  const list = (markets ?? [])
    .filter((m) => phaseOf(m, now) === tab && m.question.toLowerCase().includes(term))
    .sort((a, b) => (tab === 'open' ? a.closeTime - b.closeTime : b.closeTime - a.closeTime))

  return (
    <div className="oc-stack">
      <PageTitle kicker="Markets" title="What happens next?" />

      <div className="oc-toolbar">
        <label className="oc-search">
          <Icon name="search" size={20} />
          <input className="oc-input" placeholder="Search questions" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search markets" />
        </label>
        <div className="oc-tabs" role="tablist" aria-label="Market status">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}<em>{markets ? counts[t.id] : '–'}</em></button>
          ))}
        </div>
      </div>

      <NotDeployed />
      {isLoading && <div className="oc-feed"><Skeleton height={260} /><Skeleton height={260} /><Skeleton height={260} /></div>}
      {isError && (
        <EmptyState icon="warn" title="Could not load markets" action={<button className="oc-btn oc-btn--ghost oc-btn--sm" onClick={() => void refetch()}>Try again</button>}>
          Check your connection and try again.
        </EmptyState>
      )}
      {markets && list.length === 0 && (
        term ? (
          <EmptyState icon="search" title="No markets match" action={<button className="oc-btn oc-btn--ghost oc-btn--sm" onClick={() => setQ('')}>Clear search</button>}>
            Try another status or search term.
          </EmptyState>
        ) : (
          <EmptyState icon="clock" title={tab === 'open' ? 'No open markets' : tab === 'wait' ? 'Nothing awaiting a result' : 'No resolved markets yet'}>
            New markets appear here as soon as they are created on Arc.
          </EmptyState>
        )
      )}
      {list.length > 0 && (
        <div className="oc-feed">
          {list.map((m) => <MarketCard key={m.address} m={m} active={quick?.address === m.address} onQuick={() => setQuick(m)} />)}
        </div>
      )}

      {quick && <QuickView m={markets?.find((x) => x.address === quick.address) ?? quick} onClose={() => setQuick(null)} />}
    </div>
  )
}

function QuickView({ m, onClose }: { m: Market; onClose: () => void }) {
  const now = useNow()
  const navigate = useNavigate()
  const { update } = useOrderDraft()
  const open = phaseOf(m, now) === 'open'
  const firstRule = m.rules.split('\n').find((l) => l.trim()) ?? ''
  const buy = (side: 1 | 2) => {
    update(m.address, { side, step: 'edit' })
    navigate(`/markets/${m.address}`)
  }
  return (
    <Overlay kind="drawer" title="Quick view" onClose={onClose}>
      <div className="oc-qv">
        <div className="oc-between"><span className="oc-tag"><Icon name="pool" size={16} />Arc · USDC</span><StatusPill m={m} /></div>
        <h2 className="oc-display oc-h2">{m.question}</h2>
        <div className="oc-facts">
          <div><span className="oc-eyebrow">Pool</span><b>{formatUsdc(poolOf(m), 2)} USDC</b></div>
          <div><span className="oc-eyebrow">{open ? 'Closes in' : 'Closed'}</span><b>{open ? <Countdown ts={m.closeTime} /> : formatDateTime(m.closeTime).split(',')[0]}</b></div>
          <div><span className="oc-eyebrow">Min order</span><b>{formatUsdc(m.minStake, 6)} USDC</b></div>
        </div>
        {poolOf(m) > 0n && <PoolMeter yes={m.totalYes} no={m.totalNo} large />}
        {firstRule && <p className="oc-small oc-muted" style={{ margin: 0 }}>{firstRule}</p>}
        {open && (
          <div className="oc-side">
            <button className="oc-btn oc-btn--yes oc-btn--lg" onClick={() => buy(Side.Yes)}><Icon name="yes" size={20} />Buy YES</button>
            <button className="oc-btn oc-btn--no oc-btn--lg" onClick={() => buy(Side.No)}><Icon name="no" size={20} />Buy NO</button>
          </div>
        )}
        <Link to={`/markets/${m.address}`} className="oc-btn oc-btn--primary oc-btn--block">Open full market</Link>
      </div>
    </Overlay>
  )
}
