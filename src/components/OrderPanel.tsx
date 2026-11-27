import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useSwitchChain } from 'wagmi'
import { encodeFunctionData, erc20Abi } from 'viem'
import { Icon } from '@/components/icons'
import { Countdown, PoolSplit, SideTag, TxLink, yesBp } from '@/components/ui'
import { useConnect } from '@/components/ConnectModal'
import { YourPosition, hasStake } from '@/components/PositionCard'
import { marketAbi } from '@/contracts/abi'
import { phaseOf, poolOf, resultOf, Side, Status, type Market, type Position } from '@/contracts/types'
import { CHAIN_ID, CHAIN_NAME, USDC_ADDRESS } from '@/config/network'
import { formatCloseTime, formatUsdc, formatUsdcExact, parseUsdcInput, shortAddress } from '@/lib/format'
import { nativeToUsdc, useGasPrice, useUsdcAllowance, useUsdcBalance } from '@/hooks/useUsdc'
import { useQuote } from '@/hooks/useMarkets'
import { useTx } from '@/hooks/useTx'
import { useNow } from '@/hooks/useNow'
import { useOrderDraft, type DraftSide } from '@/order/draft'
import { useActiveWallet, useWrongChain } from '@/wallet/ActiveWallet'
import type { Call } from '@/wallet/types'

// Gas budgets used only to show a conservative network fee before signing.
const APPROVE_GAS = 100_000n
const PLACE_GAS = 300_000n
const QUICK = ['5', '10', '25', '50']
const AMOUNT_RE = /^\d*\.?\d{0,6}$/
/** An estimate that moves by this many basis points (1%) or more while reviewing must be accepted again. */
const CHANGE_BP = 100n

const u2 = (v: bigint) => formatUsdc(v, 2, true)
const fee4 = (v: bigint) => formatUsdc(v, 4, true)
const sideName = (s: number | null) => (s === Side.Yes ? 'YES' : s === Side.No ? 'NO' : '')

/** Order panel: edit, review, wallet signature, confirmation on Arc and the end states. Closed markets show status and claims. */
export default function OrderPanel({ m, position, onDone, inSheet = false }: { m: Market; position?: Position; onDone?: () => void; inSheet?: boolean }) {
  const now = useNow()
  const phase = phaseOf(m, now)
  if (phase === 'wait') return <ClosedPanel m={m} position={position} />
  if (phase === 'resolved') return <ResolvedPanel m={m} position={position} />
  return <OpenPanel m={m} position={position} onDone={onDone} inSheet={inSheet} />
}

function ClosedPanel({ m, position }: { m: Market; position?: Position }) {
  const proposed = m.status === Status.Proposed
  return (
    <div className="oc-stack">
      <div className="oc-result oc-result--wait">
        <Icon name="clock" size={24} />
        <span>
          <b>{proposed ? `${sideName(m.proposedOutcome)} proposed` : 'Orders are closed'}</b>
          <small>
            {proposed
              ? `In review. A separate finalizer can confirm it after ${formatCloseTime(m.proposedAt + m.challengeWindow)}.`
              : `Waiting for the result, due by ${formatCloseTime(m.resolveDeadline)}.`}
          </small>
        </span>
      </div>
      <p className="oc-small oc-muted" style={{ margin: 0 }}>You can read this market but not take a new position. Orders closed {formatCloseTime(m.closeTime)}.</p>
      <PoolSplit yes={m.totalYes} no={m.totalNo} amounts />
      {hasStake(position) && <YourPosition m={m} p={position!} />}
      <div className="oc-alert oc-alert--info">
        <Icon name="info" size={18} />
        <span>When the result is confirmed, winners claim from My positions. If it is cancelled or not confirmed by the deadline, every stake is refunded.</span>
      </div>
    </div>
  )
}

function ResolvedPanel({ m, position }: { m: Market; position?: Position }) {
  const r = resultOf(m)
  const win = r === 'yes' || r === 'no' ? r : null
  const why =
    m.status === Status.Cancelled
      ? `Cancelled${m.cancelReason ? `: ${m.cancelReason}` : ''}. Every stake is refundable.`
      : m.status === Status.Expired
        ? 'No result was confirmed by the deadline. Every stake is refundable.'
        : 'No one staked on the winning side, so every stake is refundable.'
  return (
    <div className="oc-stack">
      <div className="oc-eyebrow">Final result</div>
      <div className={`oc-result oc-result--${win ?? 'void'}`}>
        <Icon name={win === 'yes' ? 'yes' : win === 'no' ? 'no' : 'info'} size={28} />
        <span>
          <b>{win ? `${win.toUpperCase()} won` : m.status === Status.Cancelled ? 'Market cancelled' : m.status === Status.Expired ? 'Not resolved in time' : 'Refunded'}</b>
          <small>{win ? 'Confirmed by an independent finalizer.' : why}</small>
        </span>
      </div>
      <PoolSplit yes={m.totalYes} no={m.totalNo} amounts />
      {hasStake(position) ? <YourPosition m={m} p={position!} /> : <p className="oc-note">You have no position in this market.</p>}
    </div>
  )
}

function OpenPanel({ m, position, onDone, inSheet }: { m: Market; position?: Position; onDone?: () => void; inSheet: boolean }) {
  const wallet = useActiveWallet()
  const wrongChain = useWrongChain()
  const navigate = useNavigate()
  const { open: connect } = useConnect()
  const { switchChain, isPending: switching } = useSwitchChain()
  const { draftFor, update, clear } = useOrderDraft()
  const draft = draftFor(m.address)
  const { state, run, recheck, reset } = useTx()
  const set = (patch: Parameters<typeof update>[1]) => update(m.address, patch)

  const side = draft.side
  const amount = parseUsdcInput(draft.amount)
  const { data: balance } = useUsdcBalance(wallet.address)
  const { data: allowance } = useUsdcAllowance(wallet.address, m.address)
  const { data: gasPrice } = useGasPrice()
  const { data: payout } = useQuote(m.address, wallet.address, side, amount, `${m.totalYes}-${m.totalNo}`)

  const needsApproval = amount !== undefined && (allowance ?? 0n) < amount
  const fee = useMemo(() => (gasPrice === undefined ? undefined : nativeToUsdc(gasPrice * (PLACE_GAS + (needsApproval ? APPROVE_GAS : 0n)))), [gasPrice, needsApproval])

  const total = amount !== undefined && fee !== undefined ? amount + fee : undefined
  const tooLow = amount !== undefined && amount < m.minStake
  const broke = Boolean(wallet.address) && total !== undefined && balance !== undefined && total > balance
  const ready = Boolean(side) && amount !== undefined && !tooLow && !broke
  const pool = poolOf(m)
  const earlier = side === Side.Yes ? (position?.yesStake ?? 0n) : side === Side.No ? (position?.noStake ?? 0n) : 0n
  const includes = amount === undefined ? '' : `Includes your ${u2(amount)} USDC stake${earlier > 0n ? ` and your earlier ${u2(earlier)} USDC on ${sideName(side)}` : ''}.`

  // A guest pressed "Connect to review": open Review as soon as a wallet is active.
  useEffect(() => {
    if (wallet.address && draft.resumeReview) set({ resumeReview: false, step: ready && !wrongChain ? 'review' : 'edit' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wallet.address, draft.resumeReview])

  // Review is only valid while the order still fits (balance, wallet, chain).
  useEffect(() => {
    if (draft.step === 'review' && state.phase === 'idle' && (!wallet.address || !ready || wrongChain)) set({ step: 'edit' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.step, wallet.address, ready, wrongChain, state.phase])

  // The estimate shown when Review opened. A move of 1% or more has to be accepted again before confirming.
  const [seen, setSeen] = useState<bigint>()
  useEffect(() => {
    if (draft.step !== 'review') setSeen(undefined)
    else if (seen === undefined && payout !== undefined) setSeen(payout)
  }, [draft.step, payout, seen])
  const diff = seen !== undefined && payout !== undefined ? (payout > seen ? payout - seen : seen - payout) : 0n
  const changed = seen !== undefined && seen > 0n && diff * 10_000n >= seen * CHANGE_BP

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

  /* ---------- Transaction in progress ---------- */
  if (state.phase === 'signing' || state.phase === 'confirming') {
    const o = sent.current
    const twoSteps = batched && !wallet.batches
    const i = state.step?.index ?? 0
    const confirming = state.phase === 'confirming'
    const trail: { t: string; s: 'done' | 'now' | '' }[] = [{ t: 'Position reviewed', s: 'done' }]
    if (twoSteps) {
      // Step 0 stays active until the approval confirms; step 1 is signed, then confirmed.
      trail.push({ t: 'Allow this exact USDC amount', s: i === 0 ? 'now' : 'done' })
      trail.push({ t: 'Sign the position', s: i === 1 ? (confirming ? 'done' : 'now') : '' })
    } else {
      trail.push({ t: wallet.kind === 'embedded' ? 'Approve with passkey' : 'Sign in your wallet', s: confirming ? 'done' : 'now' })
    }
    trail.push({ t: `Confirmation on ${CHAIN_NAME}`, s: confirming && (!twoSteps || i === 1) ? 'now' : '' })
    return (
      <div className="oc-tx" role="status" aria-live="polite">
        <span className="oc-tx__ic oc-tx__ic--wait"><Icon name="spinner" size={28} className="oc-spin" /></span>
        <h3 className="oc-h3">{confirming ? `Confirming on ${CHAIN_NAME}` : wallet.kind === 'embedded' ? 'Approve with your passkey' : 'Confirm in your wallet'}</h3>
        <p className="oc-small oc-muted" style={{ margin: 0 }}>
          {o ? <><span className="oc-num">{u2(o.amount)}</span> USDC on {sideName(o.side)}. </> : null}
          {confirming ? 'This usually takes a few seconds.' : 'Nothing is sent until you approve.'}
        </p>
        <ol className="oc-trail">
          {trail.map((x) => (
            <li key={x.t} className={x.s}>
              <i>{x.s === 'done' ? <Icon name="check" size={12} strokeWidth={2.6} /> : x.s === 'now' ? <Icon name="spinner" size={12} className="oc-spin" /> : null}</i>
              {x.t}
            </li>
          ))}
        </ol>
        {state.hash && <TxLink hash={state.hash} />}
      </div>
    )
  }
  if (state.phase === 'unknown') {
    return (
      <div className="oc-tx" role="status">
        <span className="oc-tx__ic oc-tx__ic--warn"><Icon name="warn" size={28} /></span>
        <h3 className="oc-h3">Result not known yet</h3>
        <p className="oc-small oc-muted" style={{ margin: 0 }}>{state.error ?? 'The transaction was sent but its result is unclear.'} Check again before retrying so you do not place it twice.</p>
        {state.hash && <TxLink hash={state.hash} />}
        <button className="oc-btn oc-btn--primary oc-btn--block" onClick={() => void recheck()}>Check again</button>
      </div>
    )
  }
  if (state.phase === 'success') {
    const o = sent.current
    const finish = (to?: string) => {
      reset()
      clear()
      onDone?.()
      if (to) navigate(to)
    }
    return (
      <div className="oc-tx">
        <span className="oc-tx__ic oc-tx__ic--ok"><Icon name="yes" size={30} /></span>
        <h3 className="oc-h2">Position placed</h3>
        {o && <p className="oc-small oc-muted" style={{ margin: 0 }}>Your <span className="oc-num">{u2(o.amount)}</span> USDC on {sideName(o.side)} joined the pool.</p>}
        {o && (
          <dl className="oc-rows" style={{ width: '100%', textAlign: 'left' }}>
            <div><dt>Side</dt><dd><SideTag side={o.side} /></dd></div>
            <div><dt>Stake</dt><dd>{u2(o.amount)} USDC</dd></div>
            {o.payout !== undefined && <div><dt>Est. payout if correct</dt><dd>{u2(o.payout)} USDC<small>At the time of your order</small></dd></div>}
          </dl>
        )}
        {state.hash && <TxLink hash={state.hash} />}
        <button className="oc-btn oc-btn--primary oc-btn--block" onClick={() => finish('/positions')}>View my positions</button>
        <button className="oc-btn oc-btn--ghost oc-btn--block" onClick={() => finish()}>Done</button>
      </div>
    )
  }
  if (state.phase === 'error' || state.phase === 'rejected') {
    const failed = state.phase === 'error'
    return (
      <div className="oc-tx">
        <span className="oc-tx__ic oc-tx__ic--err"><Icon name={failed ? 'warn' : 'close'} size={28} /></span>
        <h3 className="oc-h3">{failed ? 'Transaction failed' : 'Request declined'}</h3>
        <p className="oc-small oc-muted" style={{ margin: 0 }}>
          {failed ? (state.error ?? 'The network rejected the transaction.') : 'You declined the request in your wallet. Nothing was sent and no fee was charged.'}
        </p>
        {side && amount !== undefined && (
          <div className="oc-alert oc-alert--info" style={{ width: '100%', textAlign: 'left' }}>
            <Icon name="check" size={18} />
            <span>Your pick (<b>{sideName(side)}</b>) and amount (<b className="oc-num">{u2(amount)} USDC</b>) are still saved.</span>
          </div>
        )}
        <button className="oc-btn oc-btn--primary oc-btn--block" disabled={!ready} onClick={() => void submit()}>Try again</button>
        <button className="oc-btn oc-btn--ghost oc-btn--block" onClick={() => { reset(); set({ step: 'edit' }) }}>Edit position</button>
      </div>
    )
  }

  /* ---------- Review position ---------- */
  if (draft.step === 'review' && side && amount !== undefined) {
    const other = side === Side.Yes ? 'NO' : 'YES'
    return (
      <div className="oc-stack">
        <button className="oc-crumb" onClick={() => set({ step: 'edit' })}><Icon name="back" size={16} />Edit</button>
        <h3 className="oc-h2" style={{ marginTop: -8 }}>Review position</h3>
        <div className="oc-review-q">
          <span className="oc-xs oc-muted">Market</span>
          <p>{m.question}</p>
          <span className="oc-xs oc-muted">Orders close {formatCloseTime(m.closeTime)}</span>
        </div>
        <dl className="oc-rows">
          <div><dt>Your side</dt><dd><SideTag side={side} /></dd></div>
          <div><dt>Stake</dt><dd>{u2(amount)} USDC</dd></div>
          <div><dt>Network fee</dt><dd>{fee === undefined ? '…' : `${fee4(fee)} USDC`}<small>Estimated maximum, paid in USDC</small></dd></div>
          <div className="total"><dt>Total cost</dt><dd>{total === undefined ? '…' : `${fee4(total)} USDC`}</dd></div>
        </dl>
        <div className="oc-payout" data-changed={changed}>
          <div className="oc-payout__top"><span>Estimated payout if correct</span><b>{payout === undefined ? '…' : u2(payout)}<span className="oc-small oc-muted"> USDC</span></b></div>
          <small>{includes} It changes as others join until orders close.</small>
          <small>If {other} wins, you lose your stake.</small>
        </div>
        {changed && seen !== undefined && payout !== undefined && (
          <div className="oc-alert oc-alert--warn" role="alert">
            <Icon name="warn" size={18} />
            <span style={{ display: 'grid', gap: 8 }}>
              <span>The pool moved. Your estimated payout changed from <b className="oc-num">{u2(seen)}</b> to <b className="oc-num">{u2(payout)}</b> USDC. Check the new estimate before you confirm.</span>
              <button className="oc-btn oc-btn--secondary oc-btn--sm" style={{ justifySelf: 'start' }} onClick={() => setSeen(payout)}>Use new estimate</button>
            </span>
          </div>
        )}
        <p className="oc-note">
          Paying from your {wallet.kind === 'embedded' ? 'in-app wallet' : 'EVM wallet'} <span className="oc-mono">{shortAddress(wallet.address)}</span> on {CHAIN_NAME}.
          {needsApproval && (wallet.batches ? ' Allowing this exact USDC amount and placing the position happen in one approval.' : ' Your wallet asks twice: first to allow this exact USDC amount, then to place the position.')}
        </p>
        <button className="oc-btn oc-btn--primary oc-btn--lg oc-btn--block" disabled={!ready || fee === undefined || payout === undefined || changed} onClick={() => void submit()}>
          Confirm position
        </button>
      </div>
    )
  }

  /* ---------- Edit ---------- */
  const maxAmount = balance !== undefined && fee !== undefined && balance > fee ? balance - fee : undefined
  const pct = yesBp(m.totalYes, m.totalNo)
  const onSideKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
    e.preventDefault()
    const nextSide = side === Side.Yes ? Side.No : Side.Yes
    set({ side: nextSide })
    e.currentTarget.querySelector<HTMLElement>(`[data-side="${nextSide}"]`)?.focus()
  }

  let cta: { label: string; disabled: boolean; onClick: () => void }
  if (!wallet.address) cta = { label: 'Connect to review', disabled: !ready, onClick: () => { set({ resumeReview: true }); connect() } }
  else if (wrongChain) cta = { label: `Switch to ${CHAIN_NAME}`, disabled: switching, onClick: () => switchChain({ chainId: CHAIN_ID }) }
  else if (broke) cta = { label: 'Not enough USDC', disabled: true, onClick: () => undefined }
  else cta = { label: 'Review position', disabled: !ready || fee === undefined, onClick: () => set({ step: 'review' }) }

  const showEstimate = Boolean(side) && amount !== undefined && !tooLow
  return (
    <div className="oc-stack">
      <div className="oc-panel-head" style={inSheet ? { alignItems: 'flex-start' } : undefined}>
        {inSheet ? <p className="oc-small oc-muted" style={{ margin: 0 }}>{m.question}</p> : <h3 className="oc-h3">Take a position</h3>}
        <span className="oc-xs oc-muted" style={{ flex: 'none' }}>Closes in <b className="oc-strong"><Countdown ts={m.closeTime} /></b></span>
      </div>

      <div className="oc-side" role="radiogroup" aria-label="Choose YES or NO" onKeyDown={onSideKey}>
        {([Side.Yes, Side.No] as const).map((k) => (
          <button
            key={k}
            type="button"
            data-side={k}
            className={k === Side.Yes ? 'y' : 'n'}
            role="radio"
            aria-checked={side === k}
            tabIndex={side === k || (!side && k === Side.Yes) ? 0 : -1}
            onClick={() => set({ side: k })}
          >
            <b><Icon name={k === Side.Yes ? 'check' : 'close'} size={18} strokeWidth={2.4} />{sideName(k)}</b>
            <span>{pool === 0n ? 'No USDC yet' : `Pool split ${Math.round((k === Side.Yes ? pct : 10_000 - pct) / 100)}%`}</span>
          </button>
        ))}
      </div>

      <div className="oc-field">
        <div className="oc-between">
          <label className="oc-label" htmlFor={`amt-${m.address}`}>Amount</label>
          <span className="oc-xs oc-muted">
            {wallet.address ? <>Available <b className="oc-strong oc-num">{balance === undefined ? '…' : u2(balance)}</b> USDC</> : 'Connect to see your balance'}
          </span>
        </div>
        <div className="oc-amount" data-invalid={tooLow || broke}>
          <input
            id={`amt-${m.address}`}
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={draft.amount}
            aria-invalid={tooLow || broke}
            aria-describedby={`amt-help-${m.address}`}
            onChange={(e) => AMOUNT_RE.test(e.target.value) && set({ amount: e.target.value })}
          />
          <b>USDC</b>
        </div>
        <div className="oc-quick" aria-label="Quick amounts">
          {QUICK.map((q) => <button key={q} type="button" aria-pressed={draft.amount === q} onClick={() => set({ amount: q })}>{q}</button>)}
          <button type="button" disabled={maxAmount === undefined} title={maxAmount === undefined ? 'Connect a wallet to use Max' : 'Balance minus the network fee'} onClick={() => maxAmount !== undefined && set({ amount: formatUsdcExact(maxAmount) })}>Max</button>
        </div>
        <div id={`amt-help-${m.address}`} className="oc-xs" aria-live="polite">
          {tooLow ? (
            <span style={{ color: 'var(--color-danger)' }}>Minimum stake is {formatUsdc(m.minStake, 6)} USDC.</span>
          ) : broke && total !== undefined ? (
            <span style={{ color: 'var(--color-danger)' }}>Not enough USDC. You need {fee4(total)} USDC including the network fee. <Link to="/wallet" className="oc-link">Deposit</Link></span>
          ) : (
            <span className="oc-muted">Minimum stake {formatUsdc(m.minStake, 6)} USDC.</span>
          )}
        </div>
      </div>

      <dl className="oc-rows">
        <div><dt>Stake</dt><dd>{amount === undefined ? '–' : `${u2(amount)} USDC`}</dd></div>
        <div><dt>Network fee</dt><dd>{fee === undefined ? '…' : `≈ ${fee4(fee)} USDC`}</dd></div>
      </dl>
      <div className="oc-payout">
        <div className="oc-payout__top">
          <span>Estimated payout if correct</span>
          <b>{showEstimate ? (payout === undefined ? '…' : u2(payout)) : '–'}<span className="oc-small oc-muted"> USDC</span></b>
        </div>
        <small>{showEstimate ? `${includes} Not guaranteed: it moves as others join.` : 'Choose a side and an amount to see your estimate.'}</small>
      </div>

      <button className="oc-btn oc-btn--primary oc-btn--lg oc-btn--block" disabled={cta.disabled} onClick={cta.onClick}>{cta.label}</button>
      {!wallet.address && <p className="oc-note" style={{ textAlign: 'center' }}>Your pick and amount are kept while you connect.</p>}
    </div>
  )
}
