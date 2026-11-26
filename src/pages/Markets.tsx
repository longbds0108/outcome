import { useState } from 'react'
import MarketCard from '@/components/MarketCard'
import Segmented from '@/components/Segmented'
import { EmptyState, NotDeployed, PageHeading, Skeleton } from '@/components/ui'
import { useMarkets } from '@/hooks/useMarkets'
import { Status } from '@/contracts/types'

type Tab = 'open' | 'pending'

export default function Markets() {
  const [tab, setTab] = useState<Tab>('open')
  const { data: markets, isLoading, isError, refetch } = useMarkets()

  const open = (markets ?? []).filter((m) => m.status === Status.Open)
  // Closed, proposed, finalized, cancelled and expired all wait on or carry a result.
  const pending = (markets ?? []).filter((m) => m.status !== Status.Open)
  const list = tab === 'open' ? open : pending

  return (
    <div>
      <PageHeading kicker="Markets" title="Thị trường" sub="Chọn một câu hỏi, đặt USDC vào Yes hoặc No trước giờ đóng lệnh." />
      <div className="mb-5">
        <Segmented
          groupId="markets"
          value={tab}
          onChange={setTab}
          options={[
            { id: 'open', label: 'Đang mở', count: markets ? open.length : undefined },
            { id: 'pending', label: 'Chờ kết quả', count: markets ? pending.length : undefined },
          ]}
        />
      </div>

      <NotDeployed />
      {isLoading && (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      )}
      {isError && (
        <EmptyState title="Không tải được dữ liệu" action={<button className="btn-ghost" onClick={() => void refetch()}>Thử lại</button>}>
          Kiểm tra kết nối mạng rồi tải lại.
        </EmptyState>
      )}
      {!isLoading && markets && list.length === 0 && (
        <EmptyState title={tab === 'open' ? 'Chưa có thị trường đang mở' : 'Chưa có thị trường chờ kết quả'}>
          Thị trường mới do admin tạo sẽ xuất hiện ở đây.
        </EmptyState>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {list.map((m, i) => <MarketCard key={m.address} market={m} index={i} />)}
      </div>
    </div>
  )
}
