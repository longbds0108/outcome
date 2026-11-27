import { useState } from 'react'
import { Link } from 'react-router-dom'
import { encodeFunctionData } from 'viem'
import { StatusPill, TxStatus } from '@/components/ui'
import { marketAbi } from '@/contracts/abi'
import { Side, Status, sideLabel, type Market } from '@/contracts/types'
import { formatDateTime } from '@/lib/format'
import { useNow } from '@/hooks/useNow'
import { useTx } from '@/hooks/useTx'
import { useActiveWallet } from '@/wallet/ActiveWallet'

export default function MarketActions({ m }: { m: Market }) {
  const wallet = useActiveWallet()
  const now = useNow()
  const { state, run, recheck, reset } = useTx()
  const [outcome, setOutcome] = useState<number>(Side.Yes)
  const [evidence, setEvidence] = useState('')
  const [reason, setReason] = useState('')

  const me = wallet.address?.toLowerCase()
  const isResolver = me === m.resolver.toLowerCase()
  const isFinalizer = me === m.finalizer.toLowerCase()
  const isAdmin = me === m.admin.toLowerCase()
  const busy = state.phase === 'signing' || state.phase === 'confirming' || state.phase === 'unknown'

  const canPropose = isResolver && m.status === Status.Closed && now + m.challengeWindow <= m.resolveDeadline
  const waitEnds = m.proposedAt + m.challengeWindow
  const canFinalize = isFinalizer && m.status === Status.Proposed && now >= waitEnds
  const canCancel = isAdmin && (m.status === Status.Open || m.status === Status.Closed || m.status === Status.Proposed || m.status === Status.Expired)

  const send = (functionName: 'propose' | 'finalize' | 'cancel', args: readonly unknown[]) =>
    run([{ to: m.address, data: encodeFunctionData({ abi: marketAbi, functionName, args } as Parameters<typeof encodeFunctionData>[0]) }])

  const roles = [isResolver && 'Resolver', isFinalizer && 'Finalizer', isAdmin && 'Admin'].filter(Boolean).join(', ')

  return (
    <article className="oc-label-block" style={{ gap: 14, alignContent: 'start' }}>
      <div className="oc-between" style={{ alignItems: 'flex-start' }}>
        <Link to={`/markets/${m.address}`} className="oc-display" style={{ fontWeight: 600, fontSize: 17, lineHeight: 1.25 }}>{m.question}</Link>
        <StatusPill m={m} />
      </div>
      <p className="oc-note" style={{ margin: 0 }}>
        Closes {formatDateTime(m.closeTime)} · Deadline {formatDateTime(m.resolveDeadline)}
        {roles && <> · Your role: <b className="oc-ivory">{roles}</b></>}
      </p>

      {canPropose && (
        <div className="oc-stack" style={{ gap: 10 }}>
          <div className="oc-eyebrow">Propose the result</div>
          <div className="oc-side" role="radiogroup" aria-label="Proposed result">
            {([Side.Yes, Side.No] as const).map((v) => (
              <button key={v} className={v === Side.Yes ? 'y' : 'n'} role="radio" aria-checked={outcome === v} onClick={() => setOutcome(v)} style={{ minHeight: 52 }}>
                <b style={{ fontSize: 18 }}>{sideLabel(v)}</b>
              </button>
            ))}
          </div>
          <input className="oc-input" placeholder="Evidence (link to the published source)" value={evidence} onChange={(e) => setEvidence(e.target.value)} />
          <button className="oc-btn oc-btn--primary oc-btn--block" disabled={busy || !evidence.trim()} onClick={() => void send('propose', [outcome, evidence.trim()])}>Propose {sideLabel(outcome)}</button>
        </div>
      )}
      {canFinalize && (
        <div className="oc-stack" style={{ gap: 10 }}>
          <div className="oc-eyebrow">Confirm the result</div>
          <p className="oc-small oc-muted" style={{ margin: 0 }}>The resolver proposed <b className="oc-ivory">{sideLabel(m.proposedOutcome)}</b>. Check the evidence, then confirm that exact result.</p>
          <button className="oc-btn oc-btn--primary oc-btn--block" disabled={busy} onClick={() => void send('finalize', [m.proposedOutcome])}>Confirm {sideLabel(m.proposedOutcome)}</button>
        </div>
      )}
      {canCancel && (
        <div className="oc-stack" style={{ gap: 10 }}>
          <div className="oc-eyebrow">Cancel market (refunds every address)</div>
          <input className="oc-input" placeholder="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          <button className="oc-btn oc-btn--ghost oc-btn--block" style={{ color: 'var(--oc-no)', borderColor: 'var(--oc-no-soft)' }} disabled={busy || !reason.trim()} onClick={() => void send('cancel', [reason.trim()])}>Cancel market</button>
        </div>
      )}
      {!canPropose && !canFinalize && !canCancel && (
        <p className="oc-note" style={{ margin: 0 }}>
          {roles
            ? m.status === Status.Proposed && isFinalizer
              ? `You can confirm after ${formatDateTime(waitEnds)}.`
              : 'No action is available for your role in this state.'
            : 'This wallet holds no role in this market.'}
        </p>
      )}
      <TxStatus state={state} onRecheck={() => void recheck()} onDismiss={reset} />
    </article>
  )
}
