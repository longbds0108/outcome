import { Link } from 'react-router-dom'
import { encodeFunctionData } from 'viem'
import { Icon } from '@/components/icons'
import { StatusPill, TxStatus } from '@/components/ui'
import { useConnect } from '@/components/ConnectModal'
import { marketAbi } from '@/contracts/abi'
import { resultOf, Side, Status, type Market, type Position } from '@/contracts/types'
import { formatUsdc } from '@/lib/format'
import { useTx } from '@/hooks/useTx'
import { useActiveWallet } from '@/wallet/ActiveWallet'

export const hasStake = (p?: Position) => Boolean(p && (p.yesStake > 0n || p.noStake > 0n))

/** One line on where this position stands. */
export function outcomeLine(m: Market, p: Position): { text: string; tone: 'yes' | 'no' | 'wait' | 'mute' } {
  const r = resultOf(m)
  if (r === 'void') return { text: m.status === Status.Cancelled ? 'Market cancelled. Your stake is refundable.' : m.status === Status.Expired ? 'Not resolved in time. Your stake is refundable.' : 'No one picked the winning side. Every stake is refundable.', tone: 'wait' }
  if (r) {
    const won = (r === 'yes' ? p.yesStake : p.noStake) > 0n
    return won ? { text: `${r.toUpperCase()} won. You picked it.`, tone: 'yes' } : { text: `${r.toUpperCase()} won. Your side lost.`, tone: 'mute' }
  }
  if (m.status === Status.Proposed) return { text: `${m.proposedOutcome === Side.Yes ? 'YES' : 'NO'} proposed, waiting for confirmation.`, tone: 'wait' }
  return { text: m.status === Status.Open ? 'Orders open. Your USDC is in the pool.' : 'Orders closed. Waiting for the result.', tone: 'wait' }
}

/** Claim winnings or a refund from one market. Hidden when there is nothing to claim. */
export function ClaimButton({ m, p, block = true }: { m: Market; p?: Position; block?: boolean }) {
  const wallet = useActiveWallet()
  const { open: connect } = useConnect()
  const { state, run, recheck, reset } = useTx()
  const busy = state.phase === 'signing' || state.phase === 'confirming' || state.phase === 'unknown'
  const settled = resultOf(m) !== undefined

  if (!settled) return null
  if (!wallet.address) {
    return <button className={`oc-btn oc-btn--ghost ${block ? 'oc-btn--block' : ''}`} onClick={connect}>Connect to check your position</button>
  }
  if (!p) return null
  if (p.claimed) return <div className="oc-alert oc-alert--info"><Icon name="check" size={18} /><span>Claimed. The USDC is in your wallet.</span></div>
  if (p.claimable === 0n) {
    return hasStake(p) ? null : <p className="oc-note" style={{ margin: 0 }}>You have no position in this market.</p>
  }
  const claim = () => run([{ to: m.address, data: encodeFunctionData({ abi: marketAbi, functionName: 'claim' }) }])
  return (
    <div className="oc-stack" style={{ gap: 10 }}>
      {state.phase !== 'success' && (
        <button className={`oc-btn oc-btn--primary ${block ? 'oc-btn--block' : ''}`} disabled={busy} onClick={() => void claim()}>
          {busy && <Icon name="spinner" size={18} className="oc-spin" />}
          {p.refund ? 'Claim refund' : 'Claim winnings'} · <span className="oc-data">{formatUsdc(p.claimable, 2, true)} USDC</span>
        </button>
      )}
      <TxStatus state={state} onRecheck={() => void recheck()} onDismiss={reset} />
    </div>
  )
}

export default function PositionCard({ m, p, link = true }: { m: Market; p: Position; link?: boolean }) {
  const line = outcomeLine(m, p)
  const color = line.tone === 'yes' ? 'var(--oc-yes)' : line.tone === 'no' ? 'var(--oc-no)' : line.tone === 'wait' ? 'var(--oc-ivory-2)' : 'var(--oc-mute)'
  return (
    <article className="oc-label-block" style={{ gap: 14 }}>
      <div className="oc-between" style={{ alignItems: 'flex-start' }}>
        {link ? (
          <Link to={`/markets/${m.address}`} className="oc-display" style={{ fontWeight: 600, fontSize: 17, lineHeight: 1.25, letterSpacing: '-0.015em' }}>{m.question}</Link>
        ) : (
          <div className="oc-eyebrow">Your position</div>
        )}
        <StatusPill m={m} />
      </div>
      <div className="oc-stakes">
        <div className="y"><span className="oc-eyebrow" style={{ color: 'inherit' }}>YES staked</span><b>{formatUsdc(p.yesStake, 2, true)}</b></div>
        <div className="n"><span className="oc-eyebrow" style={{ color: 'inherit' }}>NO staked</span><b>{formatUsdc(p.noStake, 2, true)}</b></div>
      </div>
      <p className="oc-small" style={{ margin: 0, color }}>{line.text}</p>
      <ClaimButton m={m} p={p} />
    </article>
  )
}
