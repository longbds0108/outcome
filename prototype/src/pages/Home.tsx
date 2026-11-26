import { CATEGORIES, inH, poolOf, usd } from '../data'
import { Icon } from '../icons'
import { useStore } from '../store'
import { Countdown, DemoTag, MarketCard, SectionHead } from '../ui'

export default function Home() {
  const s = useStore()
  const open = s.markets.filter((m) => m.status === 'open')
  const lead = open.find((m) => m.featured) ?? open[0]
  const closing = [...open].sort((a, b) => a.closesInH - b.closesInH).slice(0, 5)
  const hot = open.filter((m) => m.id !== lead.id && poolOf(m) > 0).sort((a, b) => poolOf(b) - poolOf(a)).slice(0, 3)
  const total = s.markets.filter((m) => m.status !== 'resolved').reduce((n, m) => n + poolOf(m), 0)

  return (
    <div className="oc-stack oc-stack--lg">
      <section className="oc-hero">
        <div className="oc-stack">
          <div className="oc-row"><span className="oc-eyebrow">Live event board</span><DemoTag /></div>
          <h1 className="oc-display oc-h1" style={{ margin: 0 }}>Call the outcome.<br /><span style={{ color: 'var(--oc-cyan)' }}>Pay in USDC.</span></h1>
          <p>Pick YES or NO on real events. Every order joins a shared USDC pool, and winners split the pool in proportion to what they put in.</p>
          <div className="oc-row">
            <button className="oc-btn oc-btn--primary oc-btn--lg" onClick={() => { s.setCat('all'); s.go('markets') }}>Explore markets <Icon name="next" size={18} /></button>
            <span className="oc-small oc-muted oc-data">{open.length} open · {usd(total, 0)} USDC in pools</span>
          </div>
        </div>
        <div className="oc-hero__lead">
          <div className="oc-eyebrow">Lead question</div>
          <MarketCard m={lead} lead onOpen={() => s.go('detail', lead.id)} onQuick={() => { s.go('markets'); s.quick(lead.id) }} />
        </div>
      </section>

      <section className="oc-stack">
        <SectionHead kicker="Closing soon" title="On the clock" />
        <div className="oc-ticker">
          {closing.map((m) => (
            <button key={m.id} onClick={() => s.go('detail', m.id)}>
              <span className="t">{m.question}</span>
              <span className="m"><span>{usd(poolOf(m), 0)} USDC</span><Countdown ts={inH(m.closesInH)} /></span>
            </button>
          ))}
        </div>
      </section>

      <section className="oc-stack">
        <SectionHead kicker="Biggest pools" title="Featured markets" action={<button className="oc-btn oc-btn--ghost oc-btn--sm" onClick={() => s.go('markets')}>View all</button>} />
        <div className="oc-feed">
          {hot.map((m) => <MarketCard key={m.id} m={m} onOpen={() => s.go('detail', m.id)} onQuick={() => { s.go('markets'); s.quick(m.id) }} />)}
        </div>
      </section>

      <section className="oc-stack">
        <SectionHead kicker="Browse by topic" title="Pick a beat" />
        <div className="oc-cats">
          {CATEGORIES.map((c) => (
            <button key={c.id} className="oc-cat" onClick={() => { s.setCat(c.id); s.go('markets') }}>
              <span className="ic"><Icon name={c.icon} size={20} /></span>
              <span><b>{c.label}</b><span>{s.markets.filter((m) => m.category === c.id && m.status === 'open').length} open</span></span>
            </button>
          ))}
        </div>
      </section>

      <section className="oc-stack">
        <SectionHead kicker="How it works" title="Three steps" />
        <div className="oc-how">
          <div><span className="n">01</span><span><b>Pick a side</b><span>Choose YES or NO on a clear question with published rules.</span></span></div>
          <div><span className="n">02</span><span><b>Join the pool</b><span>Your USDC goes into the shared pool. The bar shows the USDC split, not a prediction.</span></span></div>
          <div><span className="n">03</span><span><b>Claim if right</b><span>After the result is confirmed, winners claim a share of the pool. Cancelled markets refund everyone.</span></span></div>
        </div>
      </section>
    </div>
  )
}
