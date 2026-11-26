import { useState } from 'react'
import { Link } from 'react-router-dom'
import { encodeFunctionData } from 'viem'
import { Loader2 } from 'lucide-react'
import { StatusBadge, TxStatus } from '@/components/ui'
import { marketAbi } from '@/contracts/abi'
import { Side, Status, sideLabel, type Market } from '@/contracts/types'
import { formatDateTime } from '@/lib/format'
import { useNow } from '@/hooks/useNow'
import { useTx } from '@/hooks/useTx'
import { useActiveWallet } from '@/wallet/ActiveWallet'

export default function MarketActions({ market }: { market: Market }) {
  const wallet = useActiveWallet()
  const now = useNow()
  const { state, run, recheck, reset } = useTx()
  const [outcome, setOutcome] = useState<number>(Side.Yes)
  const [evidence, setEvidence] = useState('')
  const [reason, setReason] = useState('')

  const me = wallet.address?.toLowerCase()
  const isResolver = me === market.resolver.toLowerCase()
  const isFinalizer = me === market.finalizer.toLowerCase()
  const isAdmin = me === market.admin.toLowerCase()
  const busy = state.phase === 'signing' || state.phase === 'confirming' || state.phase === 'unknown'

  const canPropose = isResolver && market.status === Status.Closed && now + market.challengeWindow <= market.resolveDeadline
  const waitEnds = market.proposedAt + market.challengeWindow
  const canFinalize = isFinalizer && market.status === Status.Proposed && now >= waitEnds
  const canCancel = isAdmin && (market.status === Status.Open || market.status === Status.Closed || market.status === Status.Proposed || market.status === Status.Expired)

  const send = (functionName: 'propose' | 'finalize' | 'cancel', args: readonly unknown[]) =>
    run([{ to: market.address, data: encodeFunctionData({ abi: marketAbi, functionName, args } as Parameters<typeof encodeFunctionData>[0]) }])

  const roles = [isResolver && 'Resolver', isFinalizer && 'Người chốt', isAdmin && 'Admin'].filter(Boolean).join(', ')

  return (
    <article className="card flex h-full flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <Link to={`/markets/${market.address}`} className="display font-bold leading-snug text-balance hover:underline">{market.question}</Link>
        <StatusBadge status={market.status} />
      </div>
      <p className="text-xs" style={{ color: 'var(--muted)' }}>
        Đóng lệnh {formatDateTime(market.closeTime)} · Hạn chốt {formatDateTime(market.resolveDeadline)}
        {roles && <> · Vai trò của ví: <strong>{roles}</strong></>}
      </p>

      {(canPropose || canFinalize || canCancel) ? (
        <div className="space-y-4">
          {canPropose && (
            <div className="inner space-y-3 p-4">
              <div className="label">Đề xuất kết quả</div>
              <OutcomePicker value={outcome} onChange={setOutcome} />
              <input className="field" placeholder="Nguồn bằng chứng (URL công bố)" value={evidence} onChange={(e) => setEvidence(e.target.value)} />
              <button className="btn-primary w-full" disabled={busy || !evidence.trim()} onClick={() => void send('propose', [outcome, evidence.trim()])}>
                Đề xuất {sideLabel(outcome)}
              </button>
            </div>
          )}
          {canFinalize && (
            <div className="inner space-y-3 p-4">
              <div className="label">Chốt kết quả</div>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                Resolver đề xuất <strong>{sideLabel(market.proposedOutcome)}</strong>. Hãy kiểm tra nguồn rồi xác nhận đúng kết quả đó.
              </p>
              <button className="btn-primary w-full" disabled={busy} onClick={() => void send('finalize', [market.proposedOutcome])}>
                Xác nhận và chốt {sideLabel(market.proposedOutcome)}
              </button>
            </div>
          )}
          {canCancel && (
            <div className="inner space-y-3 p-4">
              <div className="label">Hủy thị trường (hoàn tiền cho mọi ví)</div>
              <input className="field" placeholder="Lý do hủy" value={reason} onChange={(e) => setReason(e.target.value)} />
              <button className="btn-ghost w-full" style={{ color: 'var(--danger)' }} disabled={busy || !reason.trim()} onClick={() => void send('cancel', [reason.trim()])}>
                Hủy thị trường
              </button>
            </div>
          )}
          {busy && <p className="flex items-center gap-2 text-xs"><Loader2 className="size-3 animate-spin" /> Đang xử lý...</p>}
        </div>
      ) : (
        <p className="text-xs" style={{ color: 'var(--subtle)' }}>
          {roles
            ? market.status === Status.Proposed && isFinalizer
              ? `Có thể chốt sau ${formatDateTime(waitEnds)}.`
              : 'Chưa có thao tác nào khả dụng cho vai trò của ví ở trạng thái này.'
            : 'Ví đang dùng không có vai trò nào trong thị trường này.'}
        </p>
      )}
      <TxStatus state={state} onRecheck={() => void recheck()} />
      {(state.phase === 'success' || state.phase === 'error') && <button className="text-xs font-semibold underline" onClick={reset}>Đóng thông báo</button>}
    </article>
  )
}

function OutcomePicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2" role="radiogroup">
      {([[Side.Yes, 'Yes'], [Side.No, 'No']] as const).map(([v, label]) => (
        <button key={label} role="radio" aria-checked={value === v} onClick={() => onChange(v)} className={`min-h-11 border text-sm font-medium uppercase tracking-[0.04em] transition-colors ${value === v ? 'border-accent bg-[rgba(155,93,229,0.14)] text-ink' : 'border-line text-ink-2 hover:border-line-strong'}`}>
          {label}
        </button>
      ))}
    </div>
  )
}
