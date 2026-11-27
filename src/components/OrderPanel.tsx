import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAccount, usePublicClient, useSwitchChain } from 'wagmi'
import { encodeFunctionData, erc20Abi, zeroAddress } from 'viem'
import { Icon } from '@/components/icons'
import { PoolMeter, TxLink } from '@/components/ui'
import { useConnect } from '@/components/ConnectModal'
import { ClaimButton } from '@/components/PositionCard'
import { marketAbi } from '@/contracts/abi'
import { phaseOf, poolOf, resultOf, Side, Status, type Market, type Position } from '@/contracts/types'
import { CHAIN_ID, CHAIN_NAME, USDC_ADDRESS } from '@/config/network'
import { formatDateTime, formatUsdc, formatUsdcExact, parseUsdcInput, shortAddress } from '@/lib/format'
import { nativeToUsdc, useGasPrice, useUsdcAllowance, useUsdcBalance } from '@/hooks/useUsdc'
import { useTx } from '@/hooks/useTx'
import { useNow } from '@/hooks/useNow'
import { useOrderDraft, type DraftSide } from '@/order/draft'
import { useActiveWallet } from '@/wallet/ActiveWallet'
import type { Call } from '@/wallet/types'

// Gas budgets used only to show a conservative network fee before signing.
const APPROVE_GAS = 100_000n
const PLACE_GAS = 300_000n
const QUICK = ['5', '10', '25', '50']
const AMOUNT_RE = /^\d*\.?\d{0,6}$/

const u2 = (v: bigint) => formatUsdc(v, 2, true)
const sideName = (s: DraftSide | null) => (s === Side.Yes ? 'YES' : s === Side.No ? 'NO' : '')

/** Order panel: edit, review, wallet signature, confirmation on Arc, and the end states. Closed markets show status and claims. */
export default function OrderPanel({ m, position, onDone }: { m: Market; position?: Position; onDone?: () => void }) {
  const now = useNow()
  const phase = phaseOf(m, now)
  if (phase === 'wait') return <ClosedPanel m={m} />
  if (phase === 'resolved') return <ResolvedPanel m={m} position={position} />
  return <OpenPanel m={m} onDone={onDone} />
}

function ClosedPanel({ m }: { m: Market }) {
  const proposed = m.status === Status.Proposed
  const waitEnds = m.proposedAt + m.challengeWindow
  return (
    <div className="oc-stack">
      <div className="oc-tx">
        <span className="oc-tx__ic oc-tx__ic--wait"><Icon name="clock" size={30} /></span>
        <h3 className="oc-display oc-h3" style={{ margin: 0 }}>{proposed ? `${m.proposedOutcome === Side.Yes ? 'YES' : 'NO'} proposed` : 'Orders are closed'}</h3>
        <p className="oc-small oc-muted" style={{ margin: 0 }}>
          {proposed
            ? `An independent finalizer can confirm it after ${formatDateTime(waitEnds)}.`
            : `This market is waiting for its result. It is due by ${formatDateTime(m.resolveDeadline)}.`}
        </p>
      </div>
      <PoolMeter yes={m.totalYes} no={m.totalNo} />
      <div className="oc-alert oc-alert--info">
        <Icon name="info" size={18} />
        <span>After the result is confirmed, winners claim here or from Positions. If it is cancelled or not confirmed by the deadline, every address gets its stake back.</span>
      </div>
    </div>
  )
}

function ResolvedPanel({ m, position }: { m: Market; position?: Position }) {
  const r = resultOf(m)
  const win = r === 'yes' || r === 'no' ? r : null
  const note = win
    ? `Confirmed by an independent finalizer.`
    : m.status === Status.Cancelled
      ? `Cancelled${m.cancelReason ? `: ${m.cancelReason}` : ''}. Every stake is refundable.`
      : m.status === Status.Expired
        ? 'No result was confirmed by the deadline. Every stake is refundable.'
        : 'No one picked the winning side, so every stake is refundable.'
  return (
    <div className="oc-stack">
      <div className="oc-tx">
        <span className={`oc-tx__ic ${win === 'no' ? 'oc-tx__ic--err' : win ? 'oc-tx__ic--ok' : 'oc-tx__ic--wait'}`}><Icon name={win === 'no' ? 'no' : win ? 'yes' : 'info'} size={30} /></span>
        <h3 className="oc-display oc-h2" style={{ margin: 0 }}>{win ? `Resolved ${win.toUpperCase()}` : m.status === Status.Expired ? 'Not resolved in time' : m.status === Status.Cancelled ? 'Market cancelled' : 'Refunded'}</h3>
        <p className="oc-small oc-muted" style={{ margin: 0 }}>{note}</p>
      </div>
      <PoolMeter yes={m.totalYes} no={m.totalNo} />
      <ClaimButton m={m} p={position} />
    </div>
  )
}

function OpenPanel({ m, onDone }: { m: Market; onDone?: () => void }) {
  const wallet = useActiveWallet()
  const { open: connect } = useConnect()
  const { chainId } = useAccount()
  const { switchChain, isPending: switching } = useSwitchChain()
  const client = usePublicClient({ chainId: CHAIN_ID })
  const { draftFor, update, clear } = useOrderDraft()
  const draft = draftFor(m.address)
  const { state, run, recheck, reset } = useTx()
  const set = (patch: Parameters<typeof update>[1]) => update(m.address, patch)

  const side = draft.side
  const amount = parseUsdcInput(draft.amount)
  const { data: balance } = useUsdcBalance(wallet.address)
  const { data: allowance } = useUsdcAllowance(wallet.address, m.address)
  const { data: gasPrice } = useGasPrice()

  const needsApproval = amount !== undefined && (allowance ?? 0n) < amount
  const fee = useMemo(() => {
    if (gasPrice === undefined) return undefined
    return nativeToUsdc(gasPrice * (PLACE_GAS + (needsApproval ? APPROVE_GAS : 0n)))
  }, [gasPrice, needsApproval])

  const { data: payout } = useQuery({
    queryKey: ['quote', m.address, wallet.address, side, amount?.toString(), m.totalYes.toString(), m.totalNo.toString()],
    enabled: Boolean(side && amount !== undefined && client),
    queryFn: () =>
      client!.readContract({ address: m.address, abi: marketAbi, functionName: 'quotePayout', args: [wallet.address ?? zeroAddress, side as number, amount as bigint] }),
  })

  const total = amount !== undefined && fee !== undefined ? amount + fee : undefined
  const tooLow = amount !== undefined && amount < m.minStake
  const broke = Boolean(wallet.address) && total !== undefined && balance !== undefined && total > balance
  const wrongChain = wallet.kind === 'evm' && chainId !== CHAIN_ID
  const ready = Boolean(side) && amount !== undefined && !tooLow && !broke
  const pool = poolOf(m)

  // A guest pressed "Connect to review order": open Review as soon as a wallet is active.
  useEffect(() => {
    if (wallet.address && draft.resumeReview) set({ resumeReview: false, step: ready && !wrongChain ? 'review' : 'edit' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wallet.address, draft.resumeReview])

  // Review is only valid while the order still fits (balance, wallet, chain).
  useEffect(() => {
    if (draft.step === 'review' && (!wallet.address || !ready || wrongChain)) set({ step: 'edit' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.step, wallet.address, ready, wrongChain])

  // Snapshot of the submitted order, so end states describe what was sent even after the pool moves.
  const sent = useRef<{ side: DraftSide; amount: bigint; payout?: bigint } | null>(null)
  const [batched, setBatched] = useState(false)

  const submit = async () => {
    if (!side || amount === undefined) return
    sent.current = { side, amount, payout }
    const calls: Call[] = []
    if (needsApproval) {
      // Allowance is limited to exactly the amount being placed.
      calls.push({ to: USDC_ADDRESS, data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [m.address, amount] }) })
    }
    calls.push({ to: m.address, data: encodeFunctionData({ abi: marketAbi, functionName: 'place', args: [side, amount] }) })
    setBatched(calls.length > 1)
    await run(calls)
  }

  /* Transaction states */
  if (state.phase === 'signing' || state.phase === 'confirming' || state.phase === 'unknown') {
    const o = sent.current
    const twoSteps = batched && wallet.kind === 'evm'
    const signingIndex = state.step?.index ?? 0
    const trail: { t: string; s: 'done' | 'now' | '' }[] = [{ t: 'Order reviewed', s: 'done' }]
    if (twoSteps) {
      trail.push({ t: 'Allow this USDC amount', s: state.phase === 'signing' && signingIndex === 0 ? 'now' : 'done' })
      trail.push({ t: 'Sign the order', s: state.phase === 'signing' ? (signingIndex === 1 ? 'now' : '') : 'done' })
    } else {
      trail.push({ t: wallet.kind === 'embedded' ? 'Passkey approval' : 'Signature', s: state.phase === 'signing' ? 'now' : 'done' })
    }
    trail.push({ t: `Confirmation on ${CHAIN_NAME}`, s: state.phase === 'signing' ? '' : 'now' })
    if (state.phase === 'unknown') {
      return (
        <div className="oc-tx" role="status">
          <span className="oc-tx__ic oc-tx__ic--wait"><Icon name="warn" size={30} /></span>
          <h3 className="oc-display oc-h3" style={{ margin: 0 }}>Result not known yet</h3>
          <p className="oc-small oc-muted" style={{ margin: 0 }}>{state.error ?? 'The transaction was sent but its result is unclear.'} Check it before trying again so you do not order twice.</p>
          {state.hash && <TxLink hash={state.hash} />}
          <button className="oc-btn oc-btn--primary oc-btn--block" onClick={() => void recheck()}>Check again</button>
        </div>
      )
    }
    return (
      <div className="oc-tx" role="status" aria-live="polite">
        <span className="oc-tx__ic oc-tx__ic--wait"><Icon name="spinner" size={30} className="oc-spin" /></span>
        <h3 className="oc-display oc-h3" style={{ margin: 0 }}>
          {state.phase === 'signing' ? (wallet.kind === 'embedded' ? 'Approve with your passkey' : 'Confirm in your wallet') : `Confirming on ${CHAIN_NAME}`}
        </h3>
        <p className="oc-small oc-muted" style={{ margin: 0 }}>{o ? `${u2(o.amount)} USDC on ${sideName(o.side)}. ` : ''}Do not close this window.</p>
        <div className="oc-trail">
          {trail.map((x) => (
            <div key={x.t} className={x.s}><i>{x.s === 'done' ? <Icon name="check" size={12} /> : x.s === 'now' ? '·' : ''}</i>{x.t}</div>
          ))}
        </div>
        {state.hash && <TxLink hash={state.hash} />}
      </div>
    )
  }
  if (state.phase === 'success') {
    const o = sent.current
    return (
      <div className="oc-tx">
        <span className="oc-tx__ic oc-tx__ic--ok"><Icon name="yes" size={32} /></span>
        <h3 className="oc-display oc-h2" style={{ margin: 0 }}>Order placed</h3>
        {o && <p className="oc-small oc-muted" style={{ margin: 0 }}>{u2(o.amount)} USDC on {sideName(o.side)} joined the pool.</p>}
        <dl className="oc-rows" style={{ width: '100%' }}>
          {o?.payout !== undefined && <div><dt>Est. payout if {sideName(o.side)} wins</dt><dd>{u2(o.payout)} USDC</dd></div>}
          {state.hash && <div><dt>Transaction</dt><dd><TxLink hash={state.hash} label={shortAddress(state.hash)} /></dd></div>}
        </dl>
        <button className="oc-btn oc-btn--primary oc-btn--block" onClick={() => { reset(); clear(); onDone?.() }}>Done</button>
      </div>
    )
  }
  if (state.phase === 'error' || state.phase === 'rejected') {
    const failed = state.phase === 'error'
    return (
      <div className="oc-tx">
        <span className="oc-tx__ic oc-tx__ic--err"><Icon name={failed ? 'warn' : 'close'} size={30} /></span>
        <h3 className="oc-display oc-h3" style={{ margin: 0 }}>{failed ? 'Transaction failed' : 'Request cancelled'}</h3>
        <p className="oc-small oc-muted" style={{ margin: 0 }}>
          {failed ? `${state.error ?? 'The network rejected the order.'} Your selection is still saved.` : 'You declined the request in your wallet. Nothing was sent.'}
        </p>
        {state.hash && <TxLink hash={state.hash} />}
        <button className="oc-btn oc-btn--primary oc-btn--block" disabled={!ready} onClick={() => void submit()}>Try again</button>
        <button className="oc-btn oc-btn--ghost oc-btn--block" onClick={() => { reset(); set({ step: 'edit' }) }}>Edit order</button>
      </div>
    )
  }

  /* Review */
  if (draft.step === 'review' && side && amount !== undefined) {
    return (
      <div className="oc-stack">
        <div className="oc-eyebrow">Review order</div>
        <p style={{ margin: 0, fontFamily: 'var(--oc-font-display)', fontWeight: 600, fontSize: 17, lineHeight: 1.25 }}>{m.question}</p>
        <dl className="oc-rows">
          <div><dt>Your pick</dt><dd><span className={`oc-status oc-status--${side === Side.Yes ? 'yes' : 'no'}`}>{sideName(side)}</span></dd></div>
          <div><dt>USDC joining the pool</dt><dd>{u2(amount)}</dd></div>
          <div><dt>Network fee (est. max)</dt><dd>{fee === undefined ? '…' : formatUsdc(fee, 6)}</dd></div>
          <div className="total"><dt>Total spend</dt><dd>{total === undefined ? '…' : `${formatUsdc(total, 6)} USDC`}</dd></div>
        </dl>
        <div className="oc-win"><span>Est. payout if {sideName(side)} wins</span><b>{payout === undefined ? '…' : u2(payout)}</b></div>
        <p className="oc-note" style={{ margin: 0 }}>
          Estimate only. Other orders change the pool until it closes. If your side loses, your USDC is not returned.
          {needsApproval && (wallet.batches
            ? ' Allowing this exact USDC amount and placing the order happen in one approval.'
            : ' Your wallet asks twice: first to allow this exact USDC amount, then to place the order.')}
          {' '}Paying from {wallet.kind === 'embedded' ? 'your in-app wallet' : 'your EVM wallet'} {shortAddress(wallet.address)}.
        </p>
        <button className="oc-btn oc-btn--primary oc-btn--lg oc-btn--block" disabled={!ready || fee === undefined} onClick={() => void submit()}>Confirm order</button>
        <button className="oc-btn oc-btn--ghost oc-btn--block" onClick={() => set({ step: 'edit' })}>Back</button>
      </div>
    )
  }

  /* Edit */
  const maxAmount = balance !== undefined && fee !== undefined && balance > fee ? balance - fee : undefined
  let cta: { label: string; disabled: boolean; onClick: () => void }
  if (!wallet.address) cta = { label: 'Connect to review order', disabled: !ready, onClick: () => { set({ resumeReview: true }); connect() } }
  else if (wrongChain) cta = { label: `Switch to ${CHAIN_NAME}`, disabled: switching, onClick: () => switchChain({ chainId: CHAIN_ID }) }
  else cta = { label: 'Review order', disabled: !ready || fee === undefined, onClick: () => set({ step: 'review' }) }

  return (
    <div className="oc-stack">
      <div className="oc-between"><div className="oc-eyebrow">Place an order</div><span className="oc-small oc-muted oc-data">Pool {formatUsdc(pool, 2)} USDC</span></div>
      <div className="oc-side" role="radiogroup" aria-label="Pick YES or NO">
        {([Side.Yes, Side.No] as const).map((k) => {
          const mine = k === Side.Yes ? m.totalYes : m.totalNo
          return (
            <button key={k} className={k === Side.Yes ? 'y' : 'n'} role="radio" aria-checked={side === k} onClick={() => set({ side: k })}>
              <b><Icon name={k === Side.Yes ? 'yes' : 'no'} size={20} />{sideName(k)}</b>
              <span>{pool === 0n ? 'No orders yet' : `${Math.round(Number((mine * 10_000n) / pool) / 100)}% of pool`}</span>
            </button>
          )
        })}
      </div>
      <label className="oc-field">
        <span className="oc-eyebrow">Amount</span>
        <div className="oc-amount">
          <input inputMode="decimal" placeholder="0.00" value={draft.amount} aria-label="USDC amount" onChange={(e) => AMOUNT_RE.test(e.target.value) && set({ amount: e.target.value })} />
          <b>USDC</b>
        </div>
      </label>
      <div className="oc-quick">
        {QUICK.map((q) => <button key={q} onClick={() => set({ amount: q })}>{q}</button>)}
        {maxAmount !== undefined && <button onClick={() => set({ amount: formatUsdcExact(maxAmount) })}>Max</button>}
      </div>
      <div className="oc-small oc-muted">
        {wallet.address
          ? <>Balance <span className="oc-data oc-ivory">{balance === undefined ? '…' : `${u2(balance)} USDC`}</span> on {CHAIN_NAME}. Minimum order <span className="oc-data">{formatUsdc(m.minStake, 6)}</span> USDC.</>
          : 'Connect later. Your pick and amount are kept.'}
      </div>
      {tooLow && <div className="oc-alert oc-alert--err"><Icon name="warn" size={18} />Minimum order is {formatUsdc(m.minStake, 6)} USDC.</div>}
      {broke && total !== undefined && <div className="oc-alert oc-alert--err"><Icon name="warn" size={18} />Not enough USDC. You need {formatUsdc(total, 6)} including the network fee. Deposit in Wallet.</div>}
      {side && amount !== undefined && !tooLow && (
        <div className="oc-win"><span>Est. payout if {sideName(side)} wins</span><b>{payout === undefined ? '…' : u2(payout)}</b></div>
      )}
      <button className="oc-btn oc-btn--primary oc-btn--lg oc-btn--block" disabled={cta.disabled} onClick={cta.onClick}>{cta.label}</button>
    </div>
  )
}
