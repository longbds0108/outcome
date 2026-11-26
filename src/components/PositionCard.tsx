import { Link } from 'react-router-dom'
import { encodeFunctionData } from 'viem'
import { Loader2 } from 'lucide-react'
import { StatusBadge, TxStatus } from '@/components/ui'
import { marketAbi } from '@/contracts/abi'
import { Side, Status, sideLabel, type Market, type Position } from '@/contracts/types'
import { formatUsdc } from '@/lib/format'
import { useTx } from '@/hooks/useTx'
import { useActiveWallet } from '@/wallet/ActiveWallet'

type Outcome = { label: string; color: string }

export function outcomeOf(market: Market, pos: Position): Outcome {
  if (market.status === Status.Cancelled) return { label: 'Thị trường đã hủy', color: 'var(--danger)' }
  if (market.status === Status.Expired) return { label: 'Hết hạn chưa chốt, hoàn tiền', color: 'var(--danger)' }
  if (market.status === Status.Finalized) {
    if (market.isRefund) return { label: 'Không có phía thắng, hoàn tiền', color: 'var(--peer)' }
    const winStake = market.winningSide === Side.Yes ? pos.yesStake : pos.noStake
    return winStake > 0n
      ? { label: `${sideLabel(market.winningSide)} thắng`, color: 'var(--success)' }
      : { label: `${sideLabel(market.winningSide)} thắng, bạn không thắng`, color: 'var(--muted)' }
  }
  if (market.status === Status.Proposed) return { label: `Đã đề xuất ${sideLabel(market.proposedOutcome)}, chờ chốt`, color: 'var(--peer)' }
  return { label: market.status === Status.Open ? 'Đang mở' : 'Chờ kết quả', color: 'var(--peer)' }
}

export default function PositionCard({ market, position, link = true }: { market: Market; position: Position; link?: boolean }) {
  const wallet = useActiveWallet()
  const { state, run, recheck, reset } = useTx()
  const outcome = outcomeOf(market, position)
  const busy = state.phase === 'signing' || state.phase === 'confirming' || state.phase === 'unknown'
  const canClaim = position.claimable > 0n && !position.claimed
  const refund = position.refund

  const claim = () => run([{ to: market.address, data: encodeFunctionData({ abi: marketAbi, functionName: 'claim' }) }])

  return (
    <article className="card flex h-full flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        {link ? (
          <Link to={`/markets/${market.address}`} className="display text-lg font-bold leading-snug hover:text-peer">
            {market.question}
          </Link>
        ) : (
          <h3 className="display text-lg font-bold">Vị thế của bạn</h3>
        )}
        <StatusBadge status={market.status} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-[15px] p-3" style={{ background: 'var(--yes-soft)' }}>
          <div className="label !text-yes">Yes đã đặt</div>
          <div className="display mt-1 text-xl font-bold tabular-nums text-yes">{formatUsdc(position.yesStake, 4)}</div>
        </div>
        <div className="rounded-[15px] p-3" style={{ background: 'var(--no-soft)' }}>
          <div className="label !text-no">No đã đặt</div>
          <div className="display mt-1 text-xl font-bold tabular-nums text-no">{formatUsdc(position.noStake, 4)}</div>
        </div>
      </div>

      <div className="space-y-1.5 text-sm">
        <p className="font-semibold" style={{ color: outcome.color }}>{outcome.label}</p>
        {market.evidenceURI && (
          <p className="break-all text-xs text-muted">
            Bằng chứng công bố:{' '}
            {/^https?:\/\//.test(market.evidenceURI) ? (
              <a className="underline underline-offset-2" href={market.evidenceURI} target="_blank" rel="noreferrer noopener">{market.evidenceURI}</a>
            ) : (
              market.evidenceURI
            )}
          </p>
        )}
        <p className="text-xs text-muted">
          Nhận tiền: {position.claimed ? 'Đã nhận' : canClaim ? `${formatUsdc(position.claimable, 4)} USDC sẵn sàng` : 'Chưa đủ điều kiện'}
        </p>
      </div>

      {(canClaim || state.phase !== 'idle') && (
        <div className="mt-auto space-y-2">
          {canClaim && (
            <button className="btn-primary w-full" disabled={busy || !wallet.address} onClick={() => void claim()}>
              {busy && <Loader2 className="size-4 animate-spin" />}
              {refund ? 'Nhận hoàn tiền' : 'Nhận tiền'} · {formatUsdc(position.claimable, 4)} USDC
            </button>
          )}
          <TxStatus state={state} onRecheck={() => void recheck()} />
          {state.phase === 'error' && <button className="min-h-9 text-xs font-semibold underline underline-offset-2" onClick={reset}>Đóng</button>}
        </div>
      )}
    </article>
  )
}
