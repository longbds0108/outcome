import { useState } from 'react'
import Segmented from '@/components/Segmented'
import { Reveal } from '@/components/Odds'
import { Link } from 'react-router-dom'
import ConnectSheet from '@/components/ConnectSheet'
import CreateMarket from '@/components/admin/CreateMarket'
import MarketActions from '@/components/admin/MarketActions'
import { useIsAdmin } from '@/components/Layout'
import { EmptyState, NotDeployed, PageHeading, Skeleton, TxLink } from '@/components/ui'
import { useMarkets } from '@/hooks/useMarkets'
import { useAdminLog, type AdminEvent } from '@/hooks/useAdminLog'
import { useActiveWallet } from '@/wallet/ActiveWallet'
import { formatDateTime, shortAddress } from '@/lib/format'
import { FACTORY_ADDRESS, FACTORY_DEPLOY_BLOCK } from '@/config/network'

const KIND_LABEL: Record<AdminEvent['kind'], string> = {
  created: 'Tạo thị trường',
  proposed: 'Đề xuất kết quả',
  finalized: 'Chốt kết quả',
  cancelled: 'Hủy thị trường',
}

export default function Admin() {
  const wallet = useActiveWallet()
  const isOwner = useIsAdmin()
  const { data: markets, isLoading } = useMarkets()
  const { data: log, isLoading: loadingLog, isError: logError } = useAdminLog(markets?.map((m) => m.address))
  const [sheet, setSheet] = useState(false)
  const [tab, setTab] = useState<'create' | 'actions' | 'log'>('create')

  if (!FACTORY_ADDRESS) {
    return <div className="space-y-5"><PageHeading title="Admin" kicker="Console" /><NotDeployed /></div>
  }
  if (!wallet.address) {
    return (
      <div className="space-y-5">
        <PageHeading title="Admin" kicker="Console" />
        <EmptyState title="Kết nối ví quản trị" action={<button className="btn-primary" onClick={() => setSheet(true)}>Kết nối</button>}>
          Tạo market, đề xuất, chốt hoặc hủy kết quả cần ví có vai trò tương ứng.
        </EmptyState>
        <ConnectSheet open={sheet} onClose={() => setSheet(false)} />
      </div>
    )
  }

  return (
    <div>
      <PageHeading kicker="Console" title="Admin" sub="Tạo thị trường và thao tác theo vai trò của ví đang dùng. Hợp đồng luôn kiểm tra lại quyền và thời gian." />
      <div className="mb-5">
        <Segmented
          groupId="admin"
          value={tab}
          onChange={setTab}
          options={[
            { id: 'create', label: 'Tạo market' },
            { id: 'actions', label: 'Thao tác', count: markets?.length },
            { id: 'log', label: 'Lịch sử' },
          ]}
        />
      </div>

      {tab === 'create' && (
        <Reveal key="create" className="mx-auto max-w-2xl">
          {isOwner ? (
            <CreateMarket />
          ) : (
            <EmptyState title="Ví này không được tạo thị trường">
              Chỉ chủ sở hữu factory mới tạo được market. Bạn vẫn có thể đề xuất, chốt hoặc hủy ở các market mà ví này giữ vai trò tương ứng.
            </EmptyState>
          )}
        </Reveal>
      )}

      {tab === 'actions' && (
        <div className="space-y-4">
          {isLoading && <Skeleton className="h-40" />}
          {markets?.length === 0 && <EmptyState title="Chưa có thị trường nào">Tạo market đầu tiên ở tab Tạo market.</EmptyState>}
          <div className="grid gap-4 md:grid-cols-2">
            {markets?.map((m, i) => <Reveal key={m.address} index={i}><MarketActions market={m} /></Reveal>)}
          </div>
        </div>
      )}

      {tab === 'log' && (
        <section className="card space-y-3 p-5 sm:p-6">
          <h2 className="label !text-ink">Lịch sử thao tác</h2>
          {loadingLog && <Skeleton className="h-28" />}
          {logError && <p className="text-sm text-muted">Không tải được lịch sử. Thử lại sau.</p>}
          {log && log.events.length === 0 && <p className="text-sm text-muted">Chưa có thao tác nào trong phạm vi đã quét.</p>}
          <ul className="divide-y divide-line text-sm">
            {log?.events.map((e) => (
              <li key={`${e.hash}-${e.logIndex}`} className="flex flex-wrap items-center justify-between gap-2 py-3.5">
                <div className="min-w-0">
                  <div className="font-semibold">{KIND_LABEL[e.kind]}</div>
                  <div className="truncate text-xs text-muted">{e.detail}</div>
                  <div className="text-xs text-subtle">
                    <span className="mono">{shortAddress(e.actor)}</span>
                    {' · '}
                    <Link className="underline underline-offset-2" to={`/markets/${e.market}`}>{shortAddress(e.market)}</Link>
                    {e.timestamp && <> · {formatDateTime(e.timestamp)}</>}
                  </div>
                </div>
                <TxLink hash={e.hash} />
              </li>
            ))}
          </ul>
          {log && !log.complete && (
            <p className="text-xs text-subtle">Mới quét tới block {log.scannedFrom.toString()} (đầu chuỗi {log.head.toString()}). Lịch sử cũ hơn chưa được hiển thị.</p>
          )}
          {!FACTORY_DEPLOY_BLOCK && (
            <p className="text-xs text-subtle">VITE_FACTORY_DEPLOY_BLOCK chưa được đặt nên chỉ hiển thị hoạt động gần đây.</p>
          )}
        </section>
      )}
    </div>
  )
}
