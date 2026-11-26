import { Check, Circle, Loader2 } from 'lucide-react'
import { Side, Status, sideLabel, type Market } from '@/contracts/types'
import { formatDateTime, formatDuration, shortAddress } from '@/lib/format'
import { explorerAddress } from '@/config/network'
import { useNow } from '@/hooks/useNow'

type StepState = 'done' | 'active' | 'todo'

function Step({ state, title, children }: { state: StepState; title: string; children?: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full" style={{ background: state === 'done' ? 'var(--success)' : state === 'active' ? 'rgba(155,93,229,0.14)' : 'var(--surface-muted)', color: state === 'done' ? '#fff' : state === 'active' ? 'var(--peer)' : 'var(--subtle)' }}>
        {state === 'done' ? <Check className="size-3.5" /> : state === 'active' ? <Loader2 className="size-3.5 animate-spin" /> : <Circle className="size-3" />}
      </span>
      <div className="min-w-0">
        <div className={`text-sm font-semibold ${state === 'todo' ? 'text-subtle' : ''}`}>{title}</div>
        <div className="mt-0.5 text-sm text-muted">{children}</div>
      </div>
    </li>
  )
}

export default function ResultPanel({ market }: { market: Market }) {
  const now = useNow()
  const st = market.status
  const proposed = market.proposedAt > 0
  const waitEnds = market.proposedAt + market.challengeWindow
  const evidence = market.evidenceURI

  return (
    <section className="space-y-5">
      <ol className="space-y-5">
        <Step state={st === Status.Open ? 'active' : 'done'} title="Đóng lệnh">
          {formatDateTime(market.closeTime)}
        </Step>
        <Step state={proposed ? 'done' : st === Status.Closed ? 'active' : 'todo'} title="Đề xuất kết quả">
          {proposed ? (
            <>
              {sideLabel(market.proposedOutcome)}. Nguồn:{' '}
              {/^https?:\/\//.test(evidence) ? <a className="underline" href={evidence} target="_blank" rel="noreferrer noopener">{evidence}</a> : evidence}
            </>
          ) : (
            'Resolver chưa đề xuất.'
          )}
        </Step>
        <Step state={st === Status.Finalized || (proposed && now >= waitEnds) ? 'done' : st === Status.Proposed ? 'active' : 'todo'} title="Thời gian chờ">
          {proposed
            ? now >= waitEnds
              ? 'Đã hết thời gian chờ.'
              : `Còn ${formatDuration(waitEnds - now)} (đến ${formatDateTime(waitEnds)}).`
            : `Kéo dài ${formatDuration(market.challengeWindow)} sau khi có đề xuất.`}
        </Step>
        <Step state={st === Status.Finalized ? 'done' : 'todo'} title="Chốt kết quả">
          {st === Status.Finalized
            ? `${sideLabel(market.winningSide)} thắng.${market.isRefund ? ' Không có vốn ở phía thắng nên mọi người được hoàn tiền.' : ''}`
            : st === Status.Cancelled
              ? `Đã hủy: ${market.cancelReason || 'không có lý do'}. Mỗi ví nhận lại phần đã đặt.`
              : st === Status.Expired
                ? 'Quá hạn chốt. Mỗi ví nhận lại phần đã đặt, không cần admin.'
                : `Hạn chốt ${formatDateTime(market.resolveDeadline)}. Quá hạn mà chưa chốt thì hoàn tiền.`}
        </Step>
      </ol>
      {st === Status.Finalized && !market.isRefund && (
        <p className="rounded-xl p-3 text-sm font-semibold" style={{ background: market.winningSide === Side.Yes ? 'rgba(26,128,71,0.1)' : 'rgba(186,43,76,0.1)', color: market.winningSide === Side.Yes ? 'var(--yes)' : 'var(--no)' }}>
          Kết quả cuối cùng: {sideLabel(market.winningSide)}
        </p>
      )}
    </section>
  )
}

export function RolesList({ market }: { market: Market }) {
  const rows: [string, string][] = [
    ['Admin (hủy)', market.admin],
    ['Resolver (đề xuất)', market.resolver],
    ['Người chốt (xác nhận)', market.finalizer],
  ]
  return (
    <dl className="space-y-1 text-xs">
      {rows.map(([label, addr]) => (
        <div key={label} className="flex justify-between gap-3">
          <dt style={{ color: 'var(--muted)' }}>{label}</dt>
          <dd><a className="mono underline" href={explorerAddress(addr)} target="_blank" rel="noreferrer">{shortAddress(addr)}</a></dd>
        </div>
      ))}
    </dl>
  )
}
