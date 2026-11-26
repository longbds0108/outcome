import type { ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, ExternalLink, Inbox, Loader2 } from 'lucide-react'
import { STATUS_LABEL, Status } from '@/contracts/types'
import { explorerTx, FACTORY_ADDRESS } from '@/config/network'
import { sharePct, formatUsdc } from '@/lib/format'
import type { TxState } from '@/hooks/useTx'

const STATUS_STYLE: Record<number, { bg: string; fg: string; dot: string }> = {
  [Status.Open]: { bg: 'var(--yes-soft)', fg: 'var(--success)', dot: 'var(--success)' },
  [Status.Closed]: { bg: 'rgba(155,93,229,0.14)', fg: 'var(--peer)', dot: 'var(--peer)' },
  [Status.Proposed]: { bg: 'rgba(155,93,229,0.14)', fg: 'var(--peer)', dot: 'var(--peer)' },
  [Status.Finalized]: { bg: 'rgba(255,255,255,0.08)', fg: 'var(--ink-2)', dot: 'var(--ink-2)' },
  [Status.Cancelled]: { bg: 'var(--no-soft)', fg: 'var(--danger)', dot: 'var(--danger)' },
  [Status.Expired]: { bg: 'var(--no-soft)', fg: 'var(--danger)', dot: 'var(--danger)' },
}

export function StatusBadge({ status }: { status: number }) {
  const s = STATUS_STYLE[status] ?? STATUS_STYLE[Status.Closed]
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[0.72rem] font-medium uppercase tracking-[0.04em]" style={{ background: s.bg, color: s.fg }}>
      <span className="size-1.5 rounded-full" style={{ background: s.dot }} />
      {STATUS_LABEL[status] ?? 'Không rõ'}
    </span>
  )
}

/** Thin split bar. The width follows the live pool shares, so it is real state, not progress. */
export function PoolBar({ yes, no, tall = false }: { yes: bigint; no: bigint; tall?: boolean }) {
  const total = yes + no
  const yesPct = sharePct(yes, total)
  return (
    <div
      className={`flex overflow-hidden rounded-full bg-white/10 ${tall ? 'h-3' : 'h-2'}`}
      role="img"
      aria-label={total === 0n ? 'Chưa có vốn trong pool' : `Yes ${yesPct.toFixed(0)}%, No ${(100 - yesPct).toFixed(0)}%`}
    >
      {total > 0n && (
        <>
          <div className="h-full" style={{ width: `${yesPct}%`, background: 'var(--yes)', transition: 'width 0.5s cubic-bezier(0.25,0.1,0.25,1)' }} />
          <div className="h-full flex-1" style={{ background: 'var(--no)', opacity: 0.85 }} />
        </>
      )}
    </div>
  )
}

/** Yes and No columns with percent and USDC. Semantic color only. */
export function SideTotals({ yes, no, large = false }: { yes: bigint; no: bigint; large?: boolean }) {
  const total = yes + no
  const yesPct = sharePct(yes, total)
  const pct = (v: number) => (total === 0n ? '–' : `${v.toFixed(0)}%`)
  return (
    <div className="grid grid-cols-2 gap-3">
      <div>
        <div className="label !text-yes">Yes</div>
        <div className={`display font-bold tabular-nums ${large ? 'text-3xl' : 'text-xl'}`} style={{ color: 'var(--yes)' }}>{pct(yesPct)}</div>
        <div className="text-xs tabular-nums text-muted">{formatUsdc(yes)} USDC</div>
      </div>
      <div className="text-right">
        <div className="label !text-no">No</div>
        <div className={`display font-bold tabular-nums ${large ? 'text-3xl' : 'text-xl'}`} style={{ color: 'var(--no)' }}>{pct(100 - yesPct)}</div>
        <div className="text-xs tabular-nums text-muted">{formatUsdc(no)} USDC</div>
      </div>
    </div>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden />
}

export function PageHeading({ title, sub, kicker, children }: { title: string; sub?: string; kicker?: string; children?: ReactNode }) {
  return (
    <div className="sp-enter mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-b border-line pb-8 pt-2 sm:pt-6">
      <div className="min-w-0">
        {kicker && <p className="label mb-4 !text-peer">{kicker}</p>}
        <h1 className="sp-display text-[clamp(2.8rem,7vw,5.5rem)]">{title}</h1>
        {sub && <p className="mt-5 max-w-xl text-base text-muted">{sub}</p>}
      </div>
      {children}
    </div>
  )
}

/** Section heading: title left, kicker right, hairline below. */
export function SectionHead({ title, kicker, action }: { title: string; kicker: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 border-b border-line pb-4">
      <h2 className="display text-[clamp(1.8rem,3.4vw,2.8rem)] leading-[1.15]">{title}</h2>
      <div className="flex items-center gap-4">
        {action}
        <span className="label !text-peer">{kicker}</span>
      </div>
    </div>
  )
}

/** Row of stat cells divided by hairlines. */
export function StatStrip({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid border-y border-line" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((it, i) => (
        <div key={it.label} className={`min-w-0 px-3 py-4 sm:px-5 ${i > 0 ? 'border-l border-line' : ''}`}>
          <dt className="label">{it.label}</dt>
          <dd className="display mt-2 text-[clamp(1.1rem,2.6vw,2rem)] tabular-nums">{it.value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="box-empty flex flex-col items-center gap-3 px-6 py-14 text-center">
      <Inbox className="size-6 text-subtle" />
      <p className="label">Trống</p>
      <h3 className="display text-xl">{title}</h3>
      {children && <p className="max-w-md text-sm text-muted">{children}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

/** Shown when no factory address is configured, so nothing can be read from chain. */
export function NotDeployed() {
  if (FACTORY_ADDRESS) return null
  return (
    <EmptyState title="Chưa kết nối hợp đồng thị trường">
      Đặt địa chỉ factory đã triển khai vào VITE_FACTORY_ADDRESS trong .env rồi khởi động lại máy chủ dev. Dữ liệu luôn được đọc trực tiếp từ hợp đồng.
    </EmptyState>
  )
}

export function TxStatus({ state, onRecheck }: { state: TxState; onRecheck?: () => void }) {
  if (state.phase === 'idle') return null
  if (state.phase === 'signing') {
    const step = state.step && state.step.total > 1 ? ` (bước ${state.step.index + 1}/${state.step.total})` : ''
    return (
      <div className="inner flex items-center gap-2.5 p-3.5 text-sm font-medium" role="status">
        <Loader2 className="size-4 animate-spin" /> Xác nhận trong ví hoặc bằng passkey{step}...
      </div>
    )
  }
  if (state.phase === 'confirming') {
    return (
      <div className="inner flex flex-wrap items-center gap-x-3 gap-y-1 p-3.5 text-sm font-medium" role="status">
        <span className="flex items-center gap-2.5"><Loader2 className="size-4 animate-spin" /> Đang xử lý trên chuỗi...</span>
        {state.hash && <TxLink hash={state.hash} />}
      </div>
    )
  }
  if (state.phase === 'success') {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl p-3.5 text-sm font-semibold" style={{ background: 'var(--yes-soft)', color: 'var(--success)' }} role="status">
        <span className="flex items-center gap-2"><CheckCircle2 className="size-4" /> Đã xác nhận</span>
        {state.hash && <TxLink hash={state.hash} />}
      </div>
    )
  }
  return (
    <div className="space-y-2 rounded-2xl p-3.5 text-sm" style={{ background: 'var(--no-soft)', color: 'var(--danger)' }} role="alert">
      <div className="flex items-start gap-2 font-medium">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
        <span>{state.error ?? 'Giao dịch thất bại.'}</span>
      </div>
      {state.phase === 'unknown' && (
        <div className="flex flex-wrap items-center gap-3">
          {state.hash && <TxLink hash={state.hash} />}
          {onRecheck && <button className="btn-ghost btn-sm" onClick={onRecheck}>Kiểm tra lại giao dịch</button>}
        </div>
      )}
    </div>
  )
}

export function TxLink({ hash }: { hash: string }) {
  return (
    <a className="inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-2" href={explorerTx(hash)} target="_blank" rel="noreferrer">
      Xem trên explorer <ExternalLink className="size-3" />
    </a>
  )
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div>
      <div className="label">{label}</div>
      <div className="display mt-1 text-xl tabular-nums">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
    </div>
  )
}
