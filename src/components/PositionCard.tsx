import { useState } from 'react'
import { Link } from 'react-router-dom'
import { encodeFunctionData } from 'viem'
import { Icon } from '@/components/icons'
import { SideTag, StatusPill, TxLink, TxStatus } from '@/components/ui'
import { useConnect } from '@/components/ConnectModal'
import { marketAbi } from '@/contracts/abi'
import { phaseOf, resultOf, Side, Status, type Market, type Phase, type Position } from '@/contracts/types'
import { formatCloseTime, formatUsdc } from '@/lib/format'
import { useClaims, type ClaimRecord } from '@/hooks/useClaims'
import { useNow } from '@/hooks/useNow'
import { useTx } from '@/hooks/useTx'
import { useActiveWallet } from '@/wallet/ActiveWallet'

export const hasStake = (p?: Position) => Boolean(p && (p.yesStake > 0n || p.noStake > 0n))
const u2 = (v: bigint) => formatUsdc(v, 2, true)

/** Position groups: still taking orders, waiting on a result, or settled. */
export type Group = 'open' | 'wait' | 'history'
export const groupOf = (phase: Phase): Group => (phase === 'resolved' ? 'history' : phase)

/** One line on where this position stands, and its tone. */
export function outcomeLine(m: Market, p: Position): { text: string; tone: 'yes' | 'no' | 'wait' | 'mute' } {
  const r = resultOf(m)
  if (r === 'void') {
    const why = m.status === Status.Cancelled ? 'Market cancelled' : m.status === Status.Expired ? 'Not resolved in time' : 'No stakes on the winning side'
    return { text: p.claimed ? `${why}. Refund claimed.` : `${why}. Your stake is refundable.`, tone: 'wait' }
  }
  if (r) {
    const won = (r === 'yes' ? p.yesStake : p.noStake) > 0n
    if (won) return { text: p.claimed ? `${r.toUpperCase()} won. Payout claimed.` : `${r.toUpperCase()} won. Your payout is ready.`, tone: 'yes' }
    return { text: `${r.toUpperCase()} won. Your side lost.`, tone: 'mute' }
  }
  if (m.status === Status.Proposed) return { text: `${m.proposedOutcome === Side.Yes ? 'YES' : 'NO'} proposed. Waiting for confirmation.`, tone: 'wait' }
  return { text: m.status === Status.Open ? 'Orders open. Your USDC is in the pool.' : 'Orders closed. Waiting for the result.', tone: 'wait' }
}

/** What a claim on this position pays (or paid): both stakes on refund, otherwise the pro-rata share of the pool. */
export function claimAmount(m: Market, p: Position): bigint {
  if (p.claimable > 0n) return p.claimable
  if (p.refund) return p.yesStake + p.noStake
  const winTotal = m.winningSide === Side.Yes ? m.totalYes : m.totalNo
  const mine = m.winningSide === Side.Yes ? p.yesStake : p.noStake
  return winTotal === 0n ? 0n : (mine * (m.totalYes + m.totalNo)) / winTotal
}

/** Claim a payout or refund. Rendered only when this wallet has something eligible to claim. */
export function ClaimButton({ m, p, block = true, onClaimed }: { m: Market; p?: Position; block?: boolean; onClaimed?: (c: ClaimRecord) => void }) {
  const wallet = useActiveWallet()
  const { open: connect } = useConnect()
  const { state, run, recheck, reset } = useTx()
  const busy = state.phase === 'signing' || state.phase === 'confirming' || state.phase === 'unknown'

  if (resultOf(m) === undefined) return null
  if (!wallet.address) return <button className={`oc-btn oc-btn--secondary ${block ? 'oc-btn--block' : ''}`} onClick={connect}>Connect to check your position</button>
  if (!p || p.claimed || p.claimable === 0n || state.phase === 'success') return null
  const claim = async () => {
    const amount = p.claimable
    const refund = p.refund
    const hash = await run([{ to: m.address, data: encodeFunctionData({ abi: marketAbi, functionName: 'claim' }) }])
    if (hash) onClaimed?.({ amount, refund, hash })
  }
  return (
    <div className="oc-stack oc-stack--sm" style={{ width: block ? '100%' : undefined }}>
      <button className={`oc-btn oc-btn--primary ${block ? 'oc-btn--block' : ''}`} disabled={busy} onClick={() => void claim()}>
        {busy && <Icon name="spinner" size={18} className="oc-spin" />}
        {p.refund ? 'Claim refund' : 'Claim payout'} · <span className="oc-num">{u2(p.claimable)} USDC</span>
      </button>
      <TxStatus state={state} onRecheck={() => void recheck()} onDismiss={reset} />
    </div>
  )
}

function Sides({ p }: { p: Position }) {
  return (
    <span className="oc-row" style={{ gap: 6 }}>
      {p.yesStake > 0n && <SideTag side={Side.Yes} />}
      {p.noStake > 0n && <SideTag side={Side.No} />}
    </span>
  )
}

const isUrl = (v: string) => /^https?:\/\//.test(v)

/** Evidence the resolver published with the proposal, as a link when it is a URL. */
export function Evidence({ uri }: { uri: string }) {
  if (!uri) return null
  return isUrl(uri) ? (
    <a className="oc-link" href={uri} target="_blank" rel="noreferrer noopener">Evidence<Icon name="external" size={13} style={{ display: 'inline', verticalAlign: '-2px', marginLeft: 3 }} /></a>
  ) : (
    <span title={uri}>Evidence: {uri}</span>
  )
}

/** Result line: proposed or final outcome, with the published evidence. */
function ResultLine({ m }: { m: Market }) {
  const r = resultOf(m)
  if (r === 'yes' || r === 'no') {
    return (
      <span className="oc-row" style={{ gap: 8 }}>
        <span>Final result <b style={{ color: r === 'yes' ? 'var(--color-yes)' : 'var(--color-no)' }}>{r.toUpperCase()}</b></span>
        {m.evidenceURI && <>·<Evidence uri={m.evidenceURI} /></>}
      </span>
    )
  }
  if (r === 'void') {
    return <span>{m.status === Status.Cancelled ? `Cancelled${m.cancelReason ? `: ${m.cancelReason}` : ''}` : m.status === Status.Expired ? 'No result confirmed by the deadline' : 'No stakes on the winning side'}. Stakes refunded.</span>
  }
  if (m.status === Status.Proposed) {
    return (
      <span className="oc-row" style={{ gap: 8 }}>
        <span>Proposed <b>{m.proposedOutcome === Side.Yes ? 'YES' : 'NO'}</b>, final after {formatCloseTime(m.proposedAt + m.challengeWindow)}</span>
        {m.evidenceURI && <>·<Evidence uri={m.evidenceURI} /></>}
      </span>
    )
  }
  return null
}

/** USDC received from a claim and the transaction that paid it. */
function Received({ m, p, claim }: { m: Market; p: Position; claim?: ClaimRecord }) {
  if (!claim && !p.claimed) return null
  const amount = claim?.amount ?? claimAmount(m, p)
  const refund = claim?.refund ?? p.refund
  return (
    <div className="oc-alert oc-alert--ok" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
      <Icon name="yes" size={18} />
      <span style={{ flex: 1 }}>Received <b className="oc-num">{u2(amount)} USDC</b> {refund ? 'refund' : 'payout'}.</span>
      {claim ? <TxLink hash={claim.hash} label="View transaction" /> : <span className="oc-xs">Transaction older than the scanned range</span>}
    </div>
  )
}

/** A position on My positions: market, side, stake, status, result with evidence, and the next action if there is one. */
export function PositionRow({ m, p, claim }: { m: Market; p: Position; claim?: ClaimRecord }) {
  const now = useNow()
  const [justClaimed, setJustClaimed] = useState<ClaimRecord>()
  const record = justClaimed ?? claim
  const group = groupOf(phaseOf(m, now))
  const line = outcomeLine(m, p)
  const color = line.tone === 'yes' ? 'var(--color-yes)' : line.tone === 'mute' ? 'var(--color-muted)' : 'var(--color-text)'
  const staked = p.yesStake + p.noStake
  const r = resultOf(m)
  const lost = r === 'yes' || r === 'no' ? (r === 'yes' ? p.yesStake : p.noStake) === 0n : false
  const claimed = p.claimed || Boolean(justClaimed)
  const canClaim = p.claimable > 0n && !claimed
  const result = <ResultLine m={m} />
  return (
    <article className="oc-pos">
      <div className="oc-stack oc-stack--sm">
        <Link to={`/markets/${m.address}`} className="oc-pos__q">{m.question}</Link>
        <div className="oc-row"><StatusPill m={m} /><span className="oc-xs" style={{ color }}>{line.text}</span></div>
      </div>
      <div className="oc-pos__grid">
        <div><span>Side</span><Sides p={p} /></div>
        <div><span>Staked</span><b>{u2(staked)} USDC</b></div>
        <div>
          <span>{group === 'history' ? (claimed ? 'Received' : lost ? 'Payout' : 'To claim') : 'Status'}</span>
          <b style={{ color: canClaim || claimed ? 'var(--color-yes)' : undefined }}>
            {group === 'history'
              ? lost ? '0.00 USDC' : `${u2(record?.amount ?? claimAmount(m, p))} USDC`
              : group === 'open' ? 'In pool' : 'In review'}
          </b>
        </div>
      </div>
      <div className="oc-pos__foot">
        {canClaim ? (
          <ClaimButton m={m} p={p} block={false} onClaimed={setJustClaimed} />
        ) : group === 'open' ? (
          <Link to={`/markets/${m.address}`} className="oc-btn oc-btn--secondary oc-btn--sm"><Icon name="plus" size={16} />Add to position</Link>
        ) : (
          <Link to={`/markets/${m.address}`} className="oc-btn oc-btn--quiet oc-btn--sm">View market<Icon name="next" size={16} /></Link>
        )}
      </div>
      {(group !== 'open' || claimed) && (
        <div className="oc-pos__detail">
          {result && <div className="oc-xs oc-muted">{result}</div>}
          {claimed && <Received m={m} p={{ ...p, claimed: true }} claim={record} />}
        </div>
      )}
    </article>
  )
}

/** "Your position" block on the market page. */
export function YourPosition({ m, p }: { m: Market; p: Position }) {
  const line = outcomeLine(m, p)
  const wallet = useActiveWallet()
  const { data: claims } = useClaims(p.claimed ? [m.address] : undefined, wallet.address)
  const [justClaimed, setJustClaimed] = useState<ClaimRecord>()
  const record = justClaimed ?? claims?.[m.address.toLowerCase()]
  const claimed = p.claimed || Boolean(justClaimed)
  return (
    <section className="oc-label-block">
      <div className="oc-between"><span className="oc-eyebrow">Your position</span><Sides p={p} /></div>
      <dl className="oc-rows">
        {p.yesStake > 0n && <div><dt>Staked on YES</dt><dd>{u2(p.yesStake)} USDC</dd></div>}
        {p.noStake > 0n && <div><dt>Staked on NO</dt><dd>{u2(p.noStake)} USDC</dd></div>}
      </dl>
      <p className="oc-small" style={{ margin: 0, color: line.tone === 'yes' ? 'var(--color-yes)' : 'var(--color-muted)' }}>{line.text}</p>
      {claimed ? <Received m={m} p={{ ...p, claimed: true }} claim={record} /> : <ClaimButton m={m} p={p} onClaimed={setJustClaimed} />}
    </section>
  )
}
