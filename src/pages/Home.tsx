import { Link } from 'react-router-dom'
import { Icon } from '@/components/icons'
import MarketCard, { FeaturedMarket } from '@/components/MarketCard'
import { EmptyState, MarketCardSkeleton, NotDeployed, SectionHead, Skeleton } from '@/components/ui'
import { useMarkets } from '@/hooks/useMarkets'
import { useNow } from '@/hooks/useNow'
import { phaseOf, poolOf, type Market } from '@/contracts/types'
import { formatUsdc } from '@/lib/format'

const byPool = (a: Market, b: Market) => {
  const d = poolOf(b) - poolOf(a)
  return d > 0n ? 1 : d < 0n ? -1 : 0
}

export default function Home() {
  const { data: markets, isLoading } = useMarkets()
  const now = useNow()
  const all = markets ?? []
  const open = all.filter((m) => phaseOf(m, now) === 'open')
  // Featured: the open market with the biggest pool, else the one closing soonest.
  const featured = [...open].sort((a, b) => byPool(a, b) || a.closeTime - b.closeTime)[0]
  // Trending: the next biggest open pools.
  const trending = open.filter((m) => m !== featured).sort(byPool).slice(0, 3)
  const inPlay = all.filter((m) => phaseOf(m, now) !== 'resolved').reduce((n, m) => n + poolOf(m), 0n)

  return (
    <div className="oc-stack oc-stack--xl">
      <section className="oc-hero">
        <div className="oc-hero__copy">
          <span className="oc-eyebrow">Prediction markets on Arc</span>
          <h1 className="oc-h1" style={{ fontSize: 'clamp(32px, 5vw, 52px)', lineHeight: 1.08 }}>Call what happens next. Settle in USDC.</h1>
          <p>Pick Yes or No on real-world questions. Every stake joins a shared USDC pool, and correct calls split it.</p>
          <div className="oc-row" style={{ gap: 12 }}>
            <Link to="/markets" className="oc-btn oc-btn--primary oc-btn--lg">Explore markets<Icon name="next" size={18} /></Link>
          </div>
          {markets && (
            <div className="oc-hero__stats">
              <span><b>{open.length}</b> open markets</span>
              <span><b>{formatUsdc(inPlay, 0)}</b> USDC in pools</span>
              <span>No sign-in needed to browse</span>
            </div>
          )}
        </div>
        <div>
          {isLoading ? (
            <Skeleton height={460} />
          ) : featured ? (
            <FeaturedMarket m={featured} />
          ) : (
            <EmptyState icon="clock" title="No open markets right now">New markets appear here as soon as they are created.</EmptyState>
          )}
        </div>
      </section>

      <NotDeployed />

      {(isLoading || trending.length > 0) && (
        <section className="oc-stack">
          <SectionHead
            title="Trending markets"
            sub="Open markets with the most USDC in their pools."
            action={<Link to="/markets" className="oc-btn oc-btn--quiet oc-btn--sm">View all<Icon name="next" size={16} /></Link>}
          />
          <div className="oc-feed">
            {isLoading ? [0, 1, 2].map((i) => <MarketCardSkeleton key={i} />) : trending.map((m) => <MarketCard key={m.address} m={m} />)}
          </div>
        </section>
      )}

      <section className="oc-stack">
        <SectionHead title="How it works" />
        <ol className="oc-steps3">
          <li><span className="n">1</span><b>Choose a market</b><span>Each market asks one clear question, with published rules, a close time and a named source.</span></li>
          <li><span className="n">2</span><b>Pick Yes or No</b><span>Enter a USDC amount. Before you confirm, you see your stake, the network fee and your estimated payout.</span></li>
          <li><span className="n">3</span><b>Track the result</b><span>After orders close, the result is proposed and confirmed. If you called it, claim your payout from My positions.</span></li>
        </ol>
      </section>
    </div>
  )
}
