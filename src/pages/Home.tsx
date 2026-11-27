import { Link } from 'react-router-dom'
import { Icon } from '@/components/icons'
import MarketCard from '@/components/MarketCard'
import { Countdown, NotDeployed, SectionHead, Skeleton } from '@/components/ui'
import { useMarkets } from '@/hooks/useMarkets'
import { useNow } from '@/hooks/useNow'
import { phaseOf, poolOf } from '@/contracts/types'
import { formatUsdc } from '@/lib/format'

const byPool = (a: { totalYes: bigint; totalNo: bigint }, b: { totalYes: bigint; totalNo: bigint }) => {
  const d = poolOf(b) - poolOf(a)
  return d > 0n ? 1 : d < 0n ? -1 : 0
}

export default function Home() {
  const { data: markets, isLoading } = useMarkets()
  const now = useNow()
  const all = markets ?? []
  const open = all.filter((m) => phaseOf(m, now) === 'open')
  // Lead question: the open market with the biggest pool, else the one closing soonest.
  const lead = [...open].sort((a, b) => byPool(a, b) || a.closeTime - b.closeTime)[0]
  const closing = [...open].sort((a, b) => a.closeTime - b.closeTime).slice(0, 5)
  const featured = open.filter((m) => m !== lead).sort(byPool).slice(0, 3)
  const inPlay = all.filter((m) => phaseOf(m, now) !== 'resolved').reduce((n, m) => n + poolOf(m), 0n)

  return (
    <div className="oc-stack oc-stack--lg">
      <section className="oc-hero">
        <div className="oc-stack">
          <span className="oc-eyebrow">Live event board</span>
          <h1 className="oc-display oc-h1" style={{ margin: 0 }}>Call the outcome.<br /><span style={{ color: 'var(--oc-cyan)' }}>Pay in USDC.</span></h1>
          <p>Pick YES or NO on real events. Every order joins a shared USDC pool, and winners split the pool in proportion to what they put in.</p>
          <div className="oc-row">
            <Link to="/markets" className="oc-btn oc-btn--primary oc-btn--lg">Explore markets <Icon name="next" size={18} /></Link>
            {markets && <span className="oc-small oc-muted oc-data">{open.length} open · {formatUsdc(inPlay, 2)} USDC in pools</span>}
          </div>
        </div>
        <div className="oc-hero__lead">
          <div className="oc-eyebrow">Lead question</div>
          {isLoading ? <Skeleton height={300} /> : lead ? <MarketCard m={lead} lead /> : (
            <div className="oc-empty"><Icon name="clock" size={28} /><b className="oc-ivory">No open markets right now</b><span className="oc-small">New markets appear here as soon as they are created.</span></div>
          )}
        </div>
      </section>

      <NotDeployed />

      {closing.length > 0 && (
        <section className="oc-stack">
          <SectionHead kicker="Closing soon" title="On the clock" />
          <div className="oc-ticker">
            {closing.map((m) => (
              <Link key={m.address} to={`/markets/${m.address}`} className="oc-ticker__item">
                <span className="t">{m.question}</span>
                <span className="m"><span>{formatUsdc(poolOf(m), 2)} USDC</span><Countdown ts={m.closeTime} /></span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {featured.length > 0 && (
        <section className="oc-stack">
          <SectionHead kicker="Biggest pools" title="Featured markets" action={<Link to="/markets" className="oc-btn oc-btn--ghost oc-btn--sm">View all</Link>} />
          <div className="oc-feed">
            {featured.map((m) => <MarketCard key={m.address} m={m} />)}
          </div>
        </section>
      )}

      <section className="oc-stack">
        <SectionHead kicker="How it works" title="Three steps" />
        <div className="oc-how">
          <div><span className="n">01</span><span><b>Pick a side</b><span>Choose YES or NO on a clear question with published rules and a named source.</span></span></div>
          <div><span className="n">02</span><span><b>Join the pool</b><span>Your USDC goes into the market contract. The bar shows the USDC split, not a prediction.</span></span></div>
          <div><span className="n">03</span><span><b>Claim if right</b><span>After an independent check confirms the result, winners claim a share of the pool. Cancelled or unresolved markets refund everyone.</span></span></div>
        </div>
      </section>
    </div>
  )
}
