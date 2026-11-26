import { useMemo, useState } from 'react'
import { CATEGORIES, dateTime, inH, poolOf, usd, type MarketStatus } from '../data'
import { Icon } from '../icons'
import { useStore } from '../store'
import { MarketCard, Overlay, PoolMeter, StatusPill, catOf, Countdown } from '../ui'

const TABS: { id: MarketStatus; label: string }[] = [
  { id: 'open', label: 'Open' },
  { id: 'wait', label: 'Awaiting result' },
  { id: 'resolved', label: 'Resolved' },
]

export default function Markets() {
  const s = useStore()
  const [tab, setTab] = useState<MarketStatus>('open')
  const [q, setQ] = useState('')
  const counts = useMemo(() => ({ open: 0, wait: 0, resolved: 0, ...Object.fromEntries(TABS.map((t) => [t.id, s.markets.filter((m) => m.status === t.id && (s.cat === 'all' || m.category === s.cat)).length])) }), [s.markets, s.cat])
  const list = s.markets
    .filter((m) => m.status === tab && (s.cat === 'all' || m.category === s.cat) && m.question.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (tab === 'open' ? a.closesInH - b.closesInH : b.closesInH - a.closesInH))
  const qm = s.markets.find((m) => m.id === s.quickId)

  return (
    <div className="oc-stack">
      <div>
        <div className="oc-eyebrow" style={{ marginBottom: 8 }}>Markets</div>
        <h1 className="oc-display oc-h1" style={{ margin: 0 }}>What happens next?</h1>
      </div>

      <div className="oc-toolbar">
        <label className="oc-search">
          <Icon name="search" size={20} />
          <input className="oc-input" placeholder="Search questions" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search markets" />
        </label>
        <div className="oc-tabs" role="tablist" aria-label="Market status">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}<em>{counts[t.id]}</em></button>
          ))}
        </div>
      </div>

      <div className="oc-chips" role="group" aria-label="Filter by topic">
        <button className="oc-chip" aria-pressed={s.cat === 'all'} onClick={() => s.setCat('all')}><Icon name="all" size={16} />All</button>
        {CATEGORIES.map((c) => (
          <button key={c.id} className="oc-chip" aria-pressed={s.cat === c.id} onClick={() => s.setCat(c.id)}><Icon name={c.icon} size={16} />{c.label}</button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="oc-empty">
          <Icon name="search" size={28} />
          <b style={{ color: 'var(--oc-ivory)' }}>No markets match</b>
          <span className="oc-small">Try another topic, status or search term.</span>
          <button className="oc-btn oc-btn--ghost oc-btn--sm" onClick={() => { setQ(''); s.setCat('all') }}>Clear filters</button>
        </div>
      ) : (
        <div className="oc-feed">
          {list.map((m) => <MarketCard key={m.id} m={m} active={m.id === s.quickId} onOpen={() => s.go('detail', m.id)} onQuick={() => s.quick(m.id)} />)}
        </div>
      )}

      {qm && (
        <Overlay kind="drawer" title="Quick view" onClose={() => s.quick(null)}>
          <div className="oc-qv">
            <div className="oc-between"><span className="oc-tag"><Icon name={catOf(qm.category).icon} size={16} />{catOf(qm.category).label}</span><StatusPill m={qm} /></div>
            <h2 className="oc-display oc-h2">{qm.question}</h2>
            <div className="oc-facts">
              <div><span className="oc-eyebrow">Pool</span><b>{usd(poolOf(qm), 0)} USDC</b></div>
              <div><span className="oc-eyebrow">{qm.status === 'open' ? 'Closes in' : 'Closed'}</span><b>{qm.status === 'open' ? <Countdown ts={inH(qm.closesInH)} /> : dateTime(inH(qm.closesInH)).split(',')[0]}</b></div>
              <div><span className="oc-eyebrow">Min order</span><b>{qm.minOrder} USDC</b></div>
            </div>
            {poolOf(qm) > 0 && <PoolMeter yes={qm.yes} no={qm.no} large />}
            <p className="oc-small oc-muted" style={{ margin: 0 }}>{qm.rules[0]}</p>
            {qm.status === 'open' ? (
              <div className="oc-side" style={{ gridTemplateColumns: '1fr 1fr' }}>
                <button className="oc-btn oc-btn--yes oc-btn--lg" onClick={() => { s.setDraft({ marketId: qm.id, side: 'yes' }); s.go('detail', qm.id) }}><Icon name="yes" size={20} />Buy YES</button>
                <button className="oc-btn oc-btn--no oc-btn--lg" onClick={() => { s.setDraft({ marketId: qm.id, side: 'no' }); s.go('detail', qm.id) }}><Icon name="no" size={20} />Buy NO</button>
              </div>
            ) : null}
            <button className="oc-btn oc-btn--primary oc-btn--block" onClick={() => s.go('detail', qm.id)}>Open full market</button>
          </div>
        </Overlay>
      )}
    </div>
  )
}
