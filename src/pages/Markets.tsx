import { useMemo, useState } from 'react'
import { Icon } from '@/components/icons'
import MarketCard from '@/components/MarketCard'
import { CATEGORY_ICON, EmptyState, MarketCardSkeleton, NotDeployed, PageHead } from '@/components/ui'
import { useMarkets } from '@/hooks/useMarkets'
import { useNow } from '@/hooks/useNow'
import { CATEGORIES, categoryOf, phaseOf, type Category, type Phase } from '@/contracts/types'

const TABS: { id: Phase; label: string }[] = [
  { id: 'open', label: 'Open' },
  { id: 'wait', label: 'Awaiting result' },
  { id: 'resolved', label: 'Resolved' },
]

export default function Markets() {
  const { data: markets, isLoading, isError, refetch } = useMarkets()
  const now = useNow()
  const [tab, setTab] = useState<Phase>('open')
  const [cat, setCat] = useState<Category | 'All'>('All')
  const [q, setQ] = useState('')

  const term = q.trim().toLowerCase()
  const matches = (markets ?? []).filter((m) => (cat === 'All' || categoryOf(m) === cat) && m.question.toLowerCase().includes(term))
  const counts = useMemo(() => {
    const c: Record<Phase, number> = { open: 0, wait: 0, resolved: 0 }
    for (const m of matches) c[phaseOf(m, now)]++
    return c
  }, [matches, now])
  // Only offer categories that have markets.
  const present = CATEGORIES.filter((c) => (markets ?? []).some((m) => categoryOf(m) === c))
  const list = matches
    .filter((m) => phaseOf(m, now) === tab)
    .sort((a, b) => (tab === 'open' ? a.closeTime - b.closeTime : b.closeTime - a.closeTime))
  const filtered = Boolean(term) || cat !== 'All'

  return (
    <div className="oc-stack oc-stack--lg">
      <PageHead title="Markets">Browse freely. Pick Yes or No on any open market to start a position.</PageHead>

      <div className="oc-stack">
        <div className="oc-toolbar">
          <label className="oc-search">
            <span className="oc-sr">Search markets</span>
            <Icon name="search" size={18} />
            <input className="oc-input" type="search" placeholder="Search markets" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <div className="oc-chips" role="group" aria-label="Category">
            <button className="oc-chip" aria-pressed={cat === 'All'} onClick={() => setCat('All')}><Icon name="all" size={16} />All</button>
            {present.map((c) => (
              <button key={c} className="oc-chip" aria-pressed={cat === c} onClick={() => setCat(c)}><Icon name={CATEGORY_ICON[c]} size={16} />{c}</button>
            ))}
          </div>
        </div>
        <div className="oc-tabs" role="tablist" aria-label="Market status">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
              {t.label}<em>{markets ? counts[t.id] : '–'}</em>
            </button>
          ))}
        </div>
      </div>

      <NotDeployed />
      {isLoading && <div className="oc-feed">{[0, 1, 2, 3, 4, 5].map((i) => <MarketCardSkeleton key={i} />)}</div>}
      {isError && (
        <EmptyState icon="warn" title="Could not load markets" action={<button className="oc-btn oc-btn--secondary" onClick={() => void refetch()}>Try again</button>}>
          Check your connection and try again.
        </EmptyState>
      )}
      {markets && list.length === 0 && (
        filtered ? (
          <EmptyState icon="search" title="No markets match" action={<button className="oc-btn oc-btn--secondary" onClick={() => { setQ(''); setCat('All') }}>Clear filters</button>}>
            Try another search, category or status.
          </EmptyState>
        ) : (
          <EmptyState icon="clock" title={tab === 'open' ? 'No open markets' : tab === 'wait' ? 'Nothing awaiting a result' : 'No resolved markets yet'}>
            New markets appear here as soon as they are created on Arc.
          </EmptyState>
        )
      )}
      {list.length > 0 && (
        <div className="oc-feed" role="tabpanel">
          {list.map((m) => <MarketCard key={m.address} m={m} />)}
        </div>
      )}
    </div>
  )
}
