import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '@/components/icons'
import { useConnect } from '@/components/ConnectModal'
import { PositionRow, groupOf, hasStake, type Group } from '@/components/PositionCard'
import { EmptyState, NotDeployed, PageHead, Skeleton } from '@/components/ui'
import { useMarkets, usePositions } from '@/hooks/useMarkets'
import { useClaims } from '@/hooks/useClaims'
import { useNow } from '@/hooks/useNow'
import { useActiveWallet } from '@/wallet/ActiveWallet'
import { phaseOf } from '@/contracts/types'
import { formatUsdc } from '@/lib/format'

const TABS: { id: Group; label: string; empty: string }[] = [
  { id: 'open', label: 'Open positions', empty: 'Positions in markets that still take orders show here.' },
  { id: 'wait', label: 'Awaiting result', empty: 'Positions in closed markets waiting for a result show here.' },
  { id: 'history', label: 'History', empty: 'Settled markets, payouts and refunds show here.' },
]

export default function Positions() {
  const wallet = useActiveWallet()
  const { open: connect } = useConnect()
  const now = useNow()
  const { data: markets, isLoading: loadingMarkets } = useMarkets()
  const { data: positions, isLoading: loadingPositions } = usePositions(markets, wallet.address)
  const [tab, setTab] = useState<Group>('open')
  const settled = (markets ?? []).filter((m) => phaseOf(m, now) === 'resolved' && positions?.[m.address]?.claimed).map((m) => m.address)
  const { data: claims } = useClaims(settled.length > 0 ? settled : undefined, wallet.address)

  const mine = (markets ?? []).filter((m) => hasStake(positions?.[m.address]))
  const groups: Record<Group, typeof mine> = { open: [], wait: [], history: [] }
  for (const m of mine) groups[groupOf(phaseOf(m, now))].push(m)
  const stakeOf = (list: typeof mine) => list.reduce((s, m) => s + positions![m.address].yesStake + positions![m.address].noStake, 0n)
  const claimable = mine.filter((m) => positions![m.address].claimable > 0n && !positions![m.address].claimed)
  const toClaim = claimable.reduce((s, m) => s + positions![m.address].claimable, 0n)
  const list = groups[tab]

  return (
    <div className="oc-stack oc-stack--lg">
      <PageHead title="My positions">Your sides, stakes, results and payouts. Positions belong to the wallet that placed them.</PageHead>
      <NotDeployed />
      {!wallet.address ? (
        <EmptyState icon="portfolio" title="Connect to see your positions" action={<button className="oc-btn oc-btn--primary" onClick={connect}>Get started</button>}>
          Connect an EVM wallet or continue with Google.
        </EmptyState>
      ) : loadingMarkets || loadingPositions ? (
        <div className="oc-stack"><div className="oc-stat-row"><Skeleton height={92} /><Skeleton height={92} /><Skeleton height={92} /></div><Skeleton height={120} /><Skeleton height={120} /></div>
      ) : mine.length === 0 ? (
        <EmptyState icon="portfolio" title="No positions yet" action={<Link to="/markets" className="oc-btn oc-btn--primary">Explore markets</Link>}>
          Pick Yes or No on an open market. Your positions show up here.
        </EmptyState>
      ) : (
        <>
          <div className="oc-stat-row">
            <div className="oc-stat"><span className="oc-eyebrow">In open markets</span><b>{formatUsdc(stakeOf(groups.open), 2, true)}</b><small>USDC · {groups.open.length} {groups.open.length === 1 ? 'position' : 'positions'}</small></div>
            <div className="oc-stat"><span className="oc-eyebrow">Awaiting result</span><b>{formatUsdc(stakeOf(groups.wait), 2, true)}</b><small>USDC · {groups.wait.length} {groups.wait.length === 1 ? 'position' : 'positions'}</small></div>
            <div className="oc-stat"><span className="oc-eyebrow">Ready to claim</span><b style={{ color: toClaim > 0n ? 'var(--color-yes)' : undefined }}>{formatUsdc(toClaim, 2, true)}</b><small>USDC · {claimable.length} {claimable.length === 1 ? 'market' : 'markets'}</small></div>
          </div>

          {claimable.length > 0 && tab !== 'history' && (
            <div className="oc-alert oc-alert--ok" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <Icon name="yes" size={18} />
              <span style={{ flex: 1 }}>You have <b className="oc-num">{formatUsdc(toClaim, 2, true)} USDC</b> ready to claim.</span>
              <button className="oc-btn oc-btn--secondary oc-btn--sm" onClick={() => setTab('history')}>Go to History</button>
            </div>
          )}

          <div className="oc-tabs" role="tablist" aria-label="Position groups">
            {TABS.map((t) => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}<em>{groups[t.id].length}</em></button>
            ))}
          </div>

          {list.length === 0 ? (
            <EmptyState icon="portfolio" title="Nothing here yet">{TABS.find((t) => t.id === tab)!.empty}</EmptyState>
          ) : (
            <div className="oc-pos-list" role="tabpanel">
              {list
                .slice()
                .sort((a, b) => Number(positions![b.address].claimable > 0n && !positions![b.address].claimed) - Number(positions![a.address].claimable > 0n && !positions![a.address].claimed) || b.closeTime - a.closeTime)
                .map((m) => <PositionRow key={m.address} m={m} p={positions![m.address]} claim={claims?.[m.address.toLowerCase()]} />)}
            </div>
          )}
        </>
      )}
    </div>
  )
}
