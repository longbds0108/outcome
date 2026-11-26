import { Link } from 'react-router-dom'
import { ArrowUpRight, Clock, Coins } from 'lucide-react'
import { OddsRing, Reveal } from '@/components/Odds'
import { PoolBar, SideTotals, StatusBadge } from '@/components/ui'
import { poolOf, Status, type Market } from '@/contracts/types'
import { formatDateTime, formatDuration, formatUsdc } from '@/lib/format'
import { useChainNow } from '@/hooks/useMarkets'

export default function MarketCard({ market, index = 0 }: { market: Market; index?: number }) {
  const now = useChainNow()
  const open = market.status === Status.Open
  const left = market.closeTime - now

  return (
    <Reveal index={index}>
      <Link to={`/markets/${market.address}`} className="card card-hover group flex h-full flex-col gap-4 p-5">
        <div className="flex items-center justify-between gap-2">
          <StatusBadge status={market.status} />
          <span className="flex items-center gap-1 text-xs font-medium text-subtle">
            <Clock className="size-3.5" />
            {open ? (left > 0 ? `Còn ${formatDuration(left)}` : 'Sắp đóng lệnh') : formatDateTime(market.closeTime)}
          </span>
        </div>

        <h3 className="display text-xl leading-snug">{market.question}</h3>

        <div className="flex items-center gap-4">
          <OddsRing yes={market.totalYes} no={market.totalNo} />
          <div className="min-w-0 flex-1 space-y-3">
            <SideTotals yes={market.totalYes} no={market.totalNo} />
            <PoolBar yes={market.totalYes} no={market.totalNo} />
          </div>
        </div>

        <div className="mt-auto flex items-center justify-between border-t border-line pt-3 text-xs">
          <span className="flex items-center gap-1.5 font-medium text-muted tabular-nums">
            <Coins className="size-3.5" /> Pool {formatUsdc(poolOf(market))} USDC
          </span>
          <span className="flex items-center gap-0.5 text-[0.72rem] font-medium uppercase tracking-[0.04em] text-peer transition-transform group-hover:translate-x-0.5">
            {open ? 'Đặt vị thế' : 'Xem chi tiết'} <ArrowUpRight className="size-3.5" />
          </span>
        </div>
      </Link>
    </Reveal>
  )
}
