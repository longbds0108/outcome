import { useState } from 'react'
import { Link } from 'react-router-dom'
import ConnectSheet from '@/components/ConnectSheet'
import { AnimatedNumber, Reveal } from '@/components/Odds'
import PositionCard from '@/components/PositionCard'
import Segmented from '@/components/Segmented'
import { EmptyState, NotDeployed, PageHeading, Skeleton } from '@/components/ui'
import { useMarkets, usePositions } from '@/hooks/useMarkets'
import { useActiveWallet } from '@/wallet/ActiveWallet'
import { formatUsdc } from '@/lib/format'

type Filter = 'all' | 'claim'

export default function Positions() {
  const wallet = useActiveWallet()
  const { data: markets, isLoading: loadingMarkets } = useMarkets()
  const { data: positions, isLoading: loadingPositions } = usePositions(markets, wallet.address)
  const [sheet, setSheet] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')

  const mine = (markets ?? []).filter((m) => {
    const p = positions?.[m.address]
    return p && (p.yesStake > 0n || p.noStake > 0n)
  })
  const claimable = mine.filter((m) => {
    const p = positions![m.address]
    return p.claimable > 0n && !p.claimed
  })
  const staked = mine.reduce((sum, m) => sum + positions![m.address].yesStake + positions![m.address].noStake, 0n)
  const toClaim = claimable.reduce((sum, m) => sum + positions![m.address].claimable, 0n)
  const list = filter === 'claim' ? claimable : mine
  const usdc = (raw: bigint) => Number(raw) / 1e6
  const fmt = (n: number) => formatUsdc(BigInt(Math.round(n * 1e6)), 4)

  return (
    <div>
      <PageHeading kicker="Positions" title="Vị thế của tôi" sub="Vị thế, khoản thắng và quyền nhận hoàn tiền thuộc địa chỉ ví đã đặt lệnh." />
      <NotDeployed />
      {!wallet.address ? (
        <EmptyState title="Kết nối để xem vị thế" action={<button className="btn-primary" onClick={() => setSheet(true)}>Kết nối</button>}>
          Dùng ví EVM hoặc đăng nhập Google để xem các vị thế của bạn.
        </EmptyState>
      ) : loadingMarkets || loadingPositions ? (
        <div className="space-y-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-56" />
        </div>
      ) : mine.length === 0 ? (
        <EmptyState title="Bạn chưa có vị thế" action={<Link to="/markets" className="btn-primary">Khám phá thị trường</Link>}>
          Các vị thế của ví đang dùng sẽ hiện ở đây sau khi đặt lệnh.
        </EmptyState>
      ) : (
        <div className="space-y-5">
          <Reveal>
            <div className="grid grid-cols-2 gap-3">
              <div className="card p-5">
                <div className="label">Đã đặt</div>
                <div className="display mt-1 text-3xl font-bold"><AnimatedNumber value={usdc(staked)} format={fmt} /></div>
                <div className="text-xs text-muted">USDC trong {mine.length} thị trường</div>
              </div>
              <div className="card p-5">
                <div className="label">Có thể nhận</div>
                <div className="display mt-1 text-3xl font-bold text-yes"><AnimatedNumber value={usdc(toClaim)} format={fmt} /></div>
                <div className="text-xs text-muted">USDC ở {claimable.length} thị trường</div>
              </div>
            </div>
          </Reveal>
          <Segmented
            groupId="positions"
            value={filter}
            onChange={setFilter}
            options={[
              { id: 'all', label: 'Tất cả', count: mine.length },
              { id: 'claim', label: 'Có thể nhận', count: claimable.length },
            ]}
          />
          {list.length === 0 && <EmptyState title="Chưa có khoản nào để nhận">Khoản thắng và hoàn tiền sẽ hiện ở đây khi thị trường được chốt hoặc hủy.</EmptyState>}
          <div className="grid gap-4 md:grid-cols-2">
            {list.map((m, i) => <Reveal key={m.address} index={i}><PositionCard market={m} position={positions![m.address]} /></Reveal>)}
          </div>
        </div>
      )}
      <ConnectSheet open={sheet} onClose={() => setSheet(false)} />
    </div>
  )
}
