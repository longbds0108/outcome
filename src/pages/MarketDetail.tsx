import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { isAddress } from 'viem'
import { ArrowLeft, Clock, ExternalLink } from 'lucide-react'
import BetPanel from '@/components/BetPanel'
import { OddsRing, Reveal } from '@/components/Odds'
import PositionCard from '@/components/PositionCard'
import ResultPanel, { RolesList } from '@/components/ResultPanel'
import Segmented from '@/components/Segmented'
import Sheet from '@/components/Sheet'
import { ActionButton } from '@/components/ActionButton'
import { EmptyState, PoolBar, SideTotals, Skeleton, StatStrip, StatusBadge } from '@/components/ui'
import { useMarket, usePosition } from '@/hooks/useMarkets'
import { useNow } from '@/hooks/useNow'
import { useActiveWallet } from '@/wallet/ActiveWallet'
import { poolOf, Status } from '@/contracts/types'
import { formatDateTime, formatDuration, formatUsdc } from '@/lib/format'

type Tab = 'rules' | 'progress' | 'details'

const isUrl = (v: string) => /^https?:\/\//.test(v)

export default function MarketDetail() {
  const { id } = useParams()
  const address = id && isAddress(id) ? id : undefined
  const { data: market, isLoading, isError } = useMarket(address)
  const wallet = useActiveWallet()
  const { data: position } = usePosition(address, wallet.address)
  const now = useNow()
  const [tab, setTab] = useState<Tab>('rules')
  const [sheet, setSheet] = useState(false)

  if (!address || isError) {
    return (
      <EmptyState title="Không tìm thấy thị trường" action={<Link to="/markets" className="btn-ghost">Về danh sách</Link>}>
        Địa chỉ không hợp lệ hoặc thị trường không tồn tại trên Arc Testnet.
      </EmptyState>
    )
  }
  if (isLoading || !market) {
    return (
      <div className="grid gap-5 lg:grid-cols-[1fr_400px]">
        <Skeleton className="h-96" />
        <Skeleton className="hidden h-96 lg:block" />
      </div>
    )
  }

  const open = market.status === Status.Open && now < market.closeTime
  const left = market.closeTime - now
  const hasPosition = position && (position.yesStake > 0n || position.noStake > 0n)

  return (
    <div className="space-y-5">
      <Link to="/markets" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted transition-colors hover:text-ink">
        <ArrowLeft className="size-4" /> Thị trường
      </Link>

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_400px]">
        <div className="space-y-5">
          <Reveal>
            <section className="card space-y-6 overflow-hidden p-5 sm:p-7">
              <div className="accent-strip absolute inset-x-0 top-0" />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusBadge status={market.status} />
                <span className="flex items-center gap-1.5 text-xs font-medium text-subtle">
                  <Clock className="size-3.5" />
                  {open ? `Còn ${formatDuration(left)} đến giờ đóng lệnh` : `Đóng lệnh ${formatDateTime(market.closeTime)}`}
                </span>
              </div>

              <h1 className="sp-display text-[clamp(2rem,4.6vw,3.4rem)] !leading-[1.12]">{market.question}</h1>

              <div className="flex items-center gap-5 sm:gap-8">
                <OddsRing yes={market.totalYes} no={market.totalNo} size={112} />
                <div className="min-w-0 flex-1 space-y-4">
                  <SideTotals yes={market.totalYes} no={market.totalNo} large />
                  <PoolBar yes={market.totalYes} no={market.totalNo} tall />
                </div>
              </div>

              <StatStrip
                items={[
                  { label: 'Tổng pool', value: <>{formatUsdc(poolOf(market))} <span className="text-xs font-medium text-subtle">USDC</span></> },
                  { label: 'Đóng lệnh', value: <span className="text-sm leading-tight">{formatDateTime(market.closeTime)}</span> },
                  { label: 'Hạn chốt', value: <span className="text-sm leading-tight">{formatDateTime(market.resolveDeadline)}</span> },
                ]}
              />
            </section>
          </Reveal>

          {hasPosition && (
            <div className="lg:hidden">
              <PositionCard market={market} position={position} link={false} />
            </div>
          )}

          <section className="card space-y-5 p-5 sm:p-7">
            <Segmented
              groupId="detail"
              value={tab}
              onChange={setTab}
              full
              options={[
                { id: 'rules', label: 'Quy tắc' },
                { id: 'progress', label: 'Tiến độ' },
                { id: 'details', label: 'Chi tiết' },
              ]}
            />
            {tab === 'rules' && (
              <div className="space-y-4">
                <p className="whitespace-pre-line text-base leading-relaxed text-ink-2">{market.rules}</p>
                {market.source && (
                  <p className="text-sm">
                    <span className="text-muted">Nguồn công bố: </span>
                    {isUrl(market.source) ? (
                      <a className="inline-flex items-center gap-1 break-all font-semibold underline underline-offset-2" href={market.source} target="_blank" rel="noreferrer noopener">
                        {market.source} <ExternalLink className="size-3 shrink-0" />
                      </a>
                    ) : (
                      market.source
                    )}
                  </p>
                )}
              </div>
            )}
            {tab === 'progress' && <ResultPanel market={market} />}
            {tab === 'details' && (
              <div className="space-y-4">
                <div className="inner space-y-3 p-4">
                  <RolesList market={market} />
                </div>
                <div className="flex justify-between gap-3 text-xs">
                  <span className="text-muted">Hash quy tắc</span>
                  <span className="mono">{market.rulesHash.slice(0, 10)}…{market.rulesHash.slice(-6)}</span>
                </div>
                <div className="flex justify-between gap-3 text-xs">
                  <span className="text-muted">Đặt tối thiểu</span>
                  <span className="tabular-nums">{formatUsdc(market.minStake, 6)} USDC</span>
                </div>
                <p className="text-xs text-subtle">Quy tắc, mốc thời gian và vai trò được khóa khi tạo market và không sửa được.</p>
              </div>
            )}
          </section>
        </div>

        <aside className="hidden space-y-5 lg:sticky lg:top-24 lg:block">
          <BetPanel market={market} />
          {hasPosition && <PositionCard market={market} position={position} link={false} />}
        </aside>
      </div>

      {/* Mobile: one primary action pinned above the tab bar, the form opens in a sheet. */}
      <div className="fixed inset-x-0 z-20 px-4 lg:hidden" style={{ bottom: 'calc(3.5rem + env(safe-area-inset-bottom) + 0.5rem)' }}>
        <ActionButton className="mx-auto flex w-full max-w-md shadow-[0_10px_30px_rgba(0,0,0,0.5)]" onClick={() => setSheet(true)}>
          {open ? 'Đặt vị thế' : 'Xem trạng thái'}
        </ActionButton>
      </div>
      <Sheet open={sheet} onClose={() => setSheet(false)} title={open ? 'Đặt vị thế' : 'Thị trường đã đóng'}>
        <BetPanel market={market} plain />
      </Sheet>
    </div>
  )
}
