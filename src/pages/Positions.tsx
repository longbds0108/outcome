import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useConnect } from '@/components/ConnectModal'
import PositionCard, { hasStake } from '@/components/PositionCard'
import { EmptyState, NotDeployed, PageTitle, Skeleton } from '@/components/ui'
import { useMarkets, usePositions } from '@/hooks/useMarkets'
import { useActiveWallet } from '@/wallet/ActiveWallet'
import { formatUsdc } from '@/lib/format'

type Filter = 'all' | 'claim'

export default function Positions() {
  const wallet = useActiveWallet()
  const { open: connect } = useConnect()
  const { data: markets, isLoading: loadingMarkets } = useMarkets()
  const { data: positions, isLoading: loadingPositions } = usePositions(markets, wallet.address)
  const [filter, setFilter] = useState<Filter>('all')

  const mine = (markets ?? []).filter((m) => hasStake(positions?.[m.address]))
  const claimable = mine.filter((m) => positions![m.address].claimable > 0n && !positions![m.address].claimed)
  const staked = mine.reduce((sum, m) => sum + positions![m.address].yesStake + positions![m.address].noStake, 0n)
  const toClaim = claimable.reduce((sum, m) => sum + positions![m.address].claimable, 0n)
  const list = filter === 'claim' ? claimable : mine

  return (
    <div className="oc-stack">
      <PageTitle kicker="Positions" title="Your positions">Positions, winnings and refunds belong to the wallet address that placed the order.</PageTitle>
      <NotDeployed />
      {!wallet.address ? (
        <EmptyState icon="receipt" title="Connect to see your positions" action={<button className="oc-btn oc-btn--primary" onClick={connect}>Connect</button>}>
          Use an EVM wallet or continue with Google.
        </EmptyState>
      ) : loadingMarkets || loadingPositions ? (
        <div className="oc-stack"><Skeleton height={96} /><Skeleton height={220} /></div>
      ) : mine.length === 0 ? (
        <EmptyState icon="receipt" title="No positions yet" action={<Link to="/markets" className="oc-btn oc-btn--primary">Explore markets</Link>}>
          Orders placed from this wallet show up here.
        </EmptyState>
      ) : (
        <>
          <div className="oc-stat-row">
            <div className="oc-stat"><span className="oc-eyebrow">Staked</span><b>{formatUsdc(staked, 2, true)}</b><span className="oc-small oc-muted">USDC in {mine.length} {mine.length === 1 ? 'market' : 'markets'}</span></div>
            <div className="oc-stat"><span className="oc-eyebrow">Ready to claim</span><b style={{ color: 'var(--oc-yes)' }}>{formatUsdc(toClaim, 2, true)}</b><span className="oc-small oc-muted">USDC in {claimable.length} {claimable.length === 1 ? 'market' : 'markets'}</span></div>
          </div>
          <div className="oc-tabs" role="tablist" aria-label="Filter positions" style={{ width: 'fit-content' }}>
            <button role="tab" aria-selected={filter === 'all'} onClick={() => setFilter('all')}>All<em>{mine.length}</em></button>
            <button role="tab" aria-selected={filter === 'claim'} onClick={() => setFilter('claim')}>Ready to claim<em>{claimable.length}</em></button>
          </div>
          {list.length === 0 ? (
            <EmptyState icon="pool" title="Nothing to claim yet">Winnings and refunds appear here once a market is resolved or cancelled.</EmptyState>
          ) : (
            <div className="oc-feed">
              {list.map((m) => <PositionCard key={m.address} m={m} p={positions![m.address]} />)}
            </div>
          )}
        </>
      )}
    </div>
  )
}
