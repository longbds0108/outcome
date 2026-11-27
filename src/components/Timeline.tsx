import { Side, Status, type Market } from '@/contracts/types'
import { formatDateTime, formatDuration } from '@/lib/format'
import { useNow } from '@/hooks/useNow'

const isUrl = (v: string) => /^https?:\/\//.test(v)

/** Market lifecycle as the contract enforces it: close, proposal, review window, final result. */
export default function Timeline({ m }: { m: Market }) {
  const now = useNow()
  const closed = now >= m.closeTime || m.status !== Status.Open
  const proposed = m.proposedAt > 0
  const waitEnds = m.proposedAt + m.challengeWindow
  const settled = m.status === Status.Finalized || m.status === Status.Cancelled || m.status === Status.Expired
  const pick = m.proposedOutcome === Side.Yes ? 'YES' : 'NO'

  const steps: { t: string; d: React.ReactNode; state: 'done' | 'now' | '' }[] = [
    { t: 'Orders open', d: 'Anyone can join the pool.', state: 'done' },
    { t: 'Orders close', d: formatDateTime(m.closeTime), state: closed ? 'done' : 'now' },
    {
      t: 'Result proposed',
      d: proposed
        ? <>{pick} proposed with evidence: {isUrl(m.evidenceURI) ? <a className="oc-link" href={m.evidenceURI} target="_blank" rel="noreferrer noopener">{m.evidenceURI}</a> : m.evidenceURI}</>
        : settled ? 'No result was proposed.' : `The resolver proposes a result with evidence after the close.`,
      state: proposed ? 'done' : closed && !settled ? 'now' : '',
    },
    {
      t: 'Review window',
      d: proposed
        ? now >= waitEnds ? `Ended ${formatDateTime(waitEnds)}.` : `Ends in ${formatDuration(waitEnds - now)} (${formatDateTime(waitEnds)}).`
        : `Lasts ${formatDuration(m.challengeWindow)} after a proposal, so anyone can check the evidence.`,
      state: proposed && (now >= waitEnds || settled) ? 'done' : proposed ? 'now' : '',
    },
    {
      t: 'Final result',
      d: m.status === Status.Finalized
        ? m.isRefund ? `${m.winningSide === Side.Yes ? 'YES' : 'NO'} confirmed. No stakes on that side, so everyone is refunded.` : `${m.winningSide === Side.Yes ? 'YES' : 'NO'} confirmed by an independent finalizer. Winners can claim.`
        : m.status === Status.Cancelled
          ? `Cancelled${m.cancelReason ? `: ${m.cancelReason}` : ''}. Every stake is refundable.`
          : m.status === Status.Expired
            ? `Not confirmed by ${formatDateTime(m.resolveDeadline)}. Every stake is refundable, no admin needed.`
            : `Due by ${formatDateTime(m.resolveDeadline)}. If it is not confirmed in time, every stake is refunded.`,
      state: settled ? 'done' : proposed && now >= waitEnds ? 'now' : '',
    },
  ]

  return (
    <ol className="oc-timeline">
      {steps.map((s) => (
        <li key={s.t} className={s.state}><b>{s.t}</b><span>{s.d}</span></li>
      ))}
    </ol>
  )
}
