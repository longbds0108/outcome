import { useState } from 'react'
import { Link } from 'react-router-dom'
import { encodeFunctionData } from 'viem'
import { Icon } from '@/components/icons'
import { Countdown, SideTag, StatusPill, TxStatus } from '@/components/ui'
import { Evidence } from '@/components/PositionCard'
import { marketAbi } from '@/contracts/abi'
import { Side, Status, sideLabel, type Market } from '@/contracts/types'
import { formatCloseTime } from '@/lib/format'
import { useNow } from '@/hooks/useNow'
import { useTx } from '@/hooks/useTx'
import { useActiveWallet } from '@/wallet/ActiveWallet'

/** One market in the operator console: its schedule, this wallet's roles, and the one action each role can take now. */
export default function MarketActions({ m }: { m: Market }) {
  const wallet = useActiveWallet()
  const now = useNow()
  const { state, run, recheck, reset } = useTx()
  const [outcome, setOutcome] = useState<number>(Side.Yes)
  const [evidence, setEvidence] = useState('')
  const [reason, setReason] = useState('')
  const [checked, setChecked] = useState(false)

  const me = wallet.address?.toLowerCase()
  const isResolver = me === m.resolver.toLowerCase()
  const isFinalizer = me === m.finalizer.toLowerCase()
  const isAdmin = me === m.admin.toLowerCase()
  const busy = state.phase === 'signing' || state.phase === 'confirming' || state.phase === 'unknown'

  const closed = now >= m.closeTime
  const waitEnds = m.proposedAt + m.challengeWindow
  const settled = m.status === Status.Finalized || m.status === Status.Cancelled
  const proposalOpen = m.status === Status.Closed || (m.status === Status.Open && closed)
  const canPropose = isResolver && proposalOpen && now + m.challengeWindow <= m.resolveDeadline
  const canFinalize = isFinalizer && m.status === Status.Proposed && now >= waitEnds && now <= m.resolveDeadline
  const canCancel = isAdmin && !settled

  const send = (functionName: 'propose' | 'finalize' | 'cancel', args: readonly unknown[]) =>
    run([{ to: m.address, data: encodeFunctionData({ abi: marketAbi, functionName, args } as Parameters<typeof encodeFunctionData>[0]) }])

  const roles = [isResolver && 'Resolver', isFinalizer && 'Finalizer', isAdmin && 'Admin'].filter(Boolean) as string[]

  let idle: string
  if (!roles.length) idle = 'This wallet holds no role in this market.'
  else if (settled) idle = 'This market is settled. No further action.'
  else if (isResolver && !closed) idle = `You can propose the result after orders close (${formatCloseTime(m.closeTime)}).`
  else if (isResolver && proposalOpen) idle = 'Too late to propose: there is no longer a full review window before the result deadline.'
  else if (isFinalizer && m.status === Status.Proposed && now < waitEnds) idle = `You can confirm after the review window ends (${formatCloseTime(waitEnds)}).`
  else if (isFinalizer && m.status !== Status.Proposed) idle = 'Waiting for the resolver to propose a result.'
  else idle = 'No action is available for your role in this state.'

  return (
    <article className="oc-label-block" style={{ alignContent: 'start' }}>
      <div className="oc-between" style={{ alignItems: 'flex-start' }}>
        <Link to={`/markets/${m.address}`} className="oc-pos__q">{m.question}</Link>
        <StatusPill m={m} />
      </div>
      <dl className="oc-rows">
        <div><dt>Orders close</dt><dd>{formatCloseTime(m.closeTime)}</dd></div>
        <div><dt>Result deadline</dt><dd>{formatCloseTime(m.resolveDeadline)}</dd></div>
        {m.status === Status.Proposed && <div><dt>Proposed</dt><dd><SideTag side={m.proposedOutcome} /><small>Review ends {formatCloseTime(waitEnds)}</small></dd></div>}
        <div><dt>Your role</dt><dd>{roles.length ? roles.join(', ') : 'None'}</dd></div>
      </dl>

      {canPropose && (
        <div className="oc-stack oc-stack--sm">
          <span className="oc-label">Propose the result</span>
          <div className="oc-side" role="radiogroup" aria-label="Proposed result">
            {([Side.Yes, Side.No] as const).map((v) => (
              <button key={v} type="button" className={v === Side.Yes ? 'y' : 'n'} role="radio" aria-checked={outcome === v} onClick={() => setOutcome(v)} style={{ minHeight: 52 }}>
                <b><Icon name={v === Side.Yes ? 'check' : 'close'} size={18} strokeWidth={2.4} />{sideLabel(v)}</b>
              </button>
            ))}
          </div>
          <label className="oc-field">
            <span className="oc-xs oc-muted">Source with the published result (link)</span>
            <input className="oc-input" placeholder={m.source || 'https://'} value={evidence} onChange={(e) => setEvidence(e.target.value)} />
          </label>
          <p className="oc-note">A {Math.round(m.challengeWindow / 60)}-minute review window starts when you propose. The finalizer can only confirm this exact result.</p>
          <button className="oc-btn oc-btn--primary oc-btn--block" disabled={busy || !evidence.trim()} onClick={() => void send('propose', [outcome, evidence.trim()])}>Propose {sideLabel(outcome)}</button>
        </div>
      )}

      {isFinalizer && m.status === Status.Proposed && (
        <div className="oc-stack oc-stack--sm">
          <span className="oc-label">Check and confirm</span>
          <div className="oc-review-q">
            <span className="oc-xs oc-muted">Resolver proposed</span>
            <span className="oc-row"><SideTag side={m.proposedOutcome} /><Evidence uri={m.evidenceURI} /></span>
            {m.source && <span className="oc-xs oc-muted">Market source: <a className="oc-link" href={m.source} target="_blank" rel="noreferrer noopener">{m.source}</a></span>}
          </div>
          {now < waitEnds ? (
            <p className="oc-note">Review window ends in <b className="oc-strong"><Countdown ts={waitEnds} /></b>. Use the time to check the evidence against the rules.</p>
          ) : canFinalize ? (
            <>
              <label className="oc-row" style={{ gap: 10, fontSize: 14, cursor: 'pointer' }}>
                <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} style={{ width: 18, height: 18, accentColor: 'var(--color-accent)' }} />
                I checked the evidence against the market rules.
              </label>
              <button className="oc-btn oc-btn--primary oc-btn--block" disabled={busy || !checked} onClick={() => void send('finalize', [m.proposedOutcome])}>Confirm {sideLabel(m.proposedOutcome)}</button>
            </>
          ) : (
            <p className="oc-note">The result deadline has passed. Every stake is now refundable.</p>
          )}
        </div>
      )}

      {canCancel && (
        <div className="oc-stack oc-stack--sm">
          <span className="oc-label">Cancel market</span>
          <p className="oc-note">Use when the rules say the market cannot be settled. Every address gets its full stake back.</p>
          <input className="oc-input" placeholder="Reason, shown to everyone" value={reason} onChange={(e) => setReason(e.target.value)} />
          <button className="oc-btn oc-btn--ghost oc-btn--block" style={{ color: 'var(--color-no)', borderColor: 'rgba(255, 135, 156, 0.4)' }} disabled={busy || !reason.trim()} onClick={() => void send('cancel', [reason.trim()])}>Cancel market</button>
        </div>
      )}

      {!canPropose && !(isFinalizer && m.status === Status.Proposed) && !canCancel && <p className="oc-note">{idle}</p>}
      <TxStatus state={state} onRecheck={() => void recheck()} onDismiss={reset} />
    </article>
  )
}
