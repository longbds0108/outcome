import { Link } from 'react-router-dom'
import { BadgeCheck, Fingerprint, Wallet } from 'lucide-react'
import { ActionLink } from '@/components/ActionButton'
import MarketCard from '@/components/MarketCard'
import { AnimatedNumber, Reveal } from '@/components/Odds'
import TextScramble from '@/components/TextScramble'
import { NotDeployed, SectionHead, Skeleton, StatStrip } from '@/components/ui'
import { useMarkets } from '@/hooks/useMarkets'
import { poolOf, Status } from '@/contracts/types'
import { formatUsdc } from '@/lib/format'
import { FACTORY_ADDRESS } from '@/config/network'

const STEPS = [
  { icon: Wallet, title: 'Nạp USDC', text: 'Kết nối ví EVM hoặc đăng nhập Google, rồi nạp USDC trên Arc.' },
  { icon: BadgeCheck, title: 'Chọn Yes hoặc No', text: 'Đặt USDC vào phía bạn tin. Tiền của hai phía nằm chung một pool.' },
  { icon: Fingerprint, title: 'Nhận kết quả', text: 'Phía đúng chia pool theo vốn góp. Market bị hủy hoặc không chốt được thì bạn lấy lại tiền.' },
]

export default function Home() {
  const { data: markets, isLoading } = useMarkets()
  const open = (markets ?? []).filter((m) => m.status === Status.Open)
  const totalPool = (markets ?? []).reduce((sum, m) => sum + poolOf(m), 0n)
  const featured = [...open].sort((a, b) => (poolOf(b) > poolOf(a) ? 1 : -1)).slice(0, 2)
  const live = Boolean(FACTORY_ADDRESS && markets)
  const int = (n: number) => Math.round(n).toString()

  return (
    <div className="space-y-20">
      <section className="sp-enter border-b border-line pb-10 pt-8 sm:pt-16">
        <p className="label !text-peer">Dự đoán Yes/No trên Arc</p>
        <h1 className="sp-display mt-6 max-w-4xl text-[clamp(3.2rem,9vw,7.5rem)]">
          Đặt USDC vào điều bạn tin <TextScramble text="sẽ xảy ra." />
        </h1>
        <p className="mt-8 max-w-xl text-base text-muted sm:text-lg">
          Mỗi thị trường là một câu hỏi Yes/No với quy tắc và nguồn công bố rõ ràng. Tiền nằm trong hợp đồng, kết quả do hai bên độc lập xác nhận, phí nền tảng 0%.
        </p>
        <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-4">
          <ActionLink to="/markets">Khám phá thị trường</ActionLink>
          <Link to="/wallet" className="min-h-11 content-center text-[0.72rem] font-medium uppercase tracking-[0.04em] text-ink-2 underline underline-offset-[7px] hover:text-peer">
            Nạp USDC
          </Link>
        </div>
        <div className="mt-14">
          <StatStrip
            items={[
              { label: 'Đang mở', value: live ? <AnimatedNumber value={open.length} format={int} /> : '–' },
              { label: 'Tổng thị trường', value: live ? <AnimatedNumber value={markets?.length ?? 0} format={int} /> : '–' },
              { label: 'Tổng pool (USDC)', value: live ? <AnimatedNumber value={Number(totalPool) / 1e6} format={(n) => formatUsdc(BigInt(Math.round(n * 1e6)))} /> : '–' },
            ]}
          />
        </div>
      </section>

      <section className="space-y-6">
        <SectionHead title="Thị trường nổi bật" kicker="01 / Markets" action={<Link to="/markets" className="min-h-11 content-center text-[0.75rem] font-medium uppercase tracking-[0.04em] text-ink-2 hover:text-peer">Xem tất cả</Link>} />
        <NotDeployed />
        {isLoading && (
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          {featured.map((m, i) => <MarketCard key={m.address} market={m} index={i} />)}
        </div>
        {!isLoading && markets && featured.length === 0 && (
          <p className="text-sm text-muted">Chưa có thị trường đang mở. Thị trường mới do admin tạo sẽ xuất hiện ở đây.</p>
        )}
      </section>

      <section className="space-y-8">
        <SectionHead title="Cách hoạt động" kicker="02 / Flow" />
        <ol className="grid gap-x-5 gap-y-10 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <Reveal key={s.title} index={i}>
              <li className="card-hover relative border-t pt-5 [border-top-color:var(--border-strong)]">
                <span className="label absolute right-0 top-5">{String(i + 1).padStart(2, '0')}</span>
                <s.icon className="size-5 text-peer" />
                <h3 className="mt-5 text-[0.95rem] font-medium">{s.title}</h3>
                <p className="mt-10 max-w-sm text-base text-muted">{s.text}</p>
              </li>
            </Reveal>
          ))}
        </ol>

        <div className="card">
          <div className="border-b border-line px-5 py-4 sm:px-6">
            <h3 className="label !text-ink"><span className="mr-2 !text-subtle">03</span> Ví dụ chia thưởng (minh họa, không phải dữ liệu thật)</h3>
          </div>
          <div className="grid gap-5 px-5 py-5 sm:grid-cols-[1fr_auto] sm:items-center sm:px-6">
            <p className="text-[0.95rem] text-ink-2">
              Pool có <strong className="font-semibold text-yes">60 USDC ở Yes</strong> và <strong className="font-semibold text-no">40 USDC ở No</strong>. Một ví đã góp 6 USDC vào Yes. Nếu Yes thắng, ví đó nhận
              6 × 100 ÷ 60 = <strong className="font-semibold text-ink">10 USDC</strong> trước phí mạng.
            </p>
            <div className="inner px-8 py-4 text-center">
              <div className="label">Nhận về</div>
              <div className="display text-5xl tabular-nums text-yes">10</div>
              <div className="text-xs text-muted">USDC</div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
