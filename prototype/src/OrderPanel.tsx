import { NETWORK_FEE, estPayout, poolOf, short, usd, usd2, dateTime, inH, type Market } from './data'
import { Icon } from './icons'
import { useStore } from './store'
import { PoolMeter } from './ui'

const QUICK = [5, 10, 25, 50]
const DEMO_HASH = '0xDEMO7a41…c09e'

function parse(amount: string) {
  const n = Number(amount)
  return Number.isFinite(n) && n > 0 && /^\d*\.?\d{0,6}$/.test(amount) ? n : 0
}

/** Order panel: edit, review, wallet signature, confirmation, and the four end states. */
export default function OrderPanel({ m, onDone }: { m: Market; onDone?: () => void }) {
  const s = useStore()
  const { draft, orderStep: step, account, balance } = s
  const amount = parse(draft.amount)
  const side = draft.side
  const mine = s.positions[m.id]
  const payout = side && amount ? estPayout(m, side, amount, mine?.[side] ?? 0) : 0
  const total = amount + NETWORK_FEE
  const tooLow = amount > 0 && amount < m.minOrder
  const broke = Boolean(account) && amount > 0 && total > balance
  const ready = Boolean(side) && amount >= m.minOrder && !broke

  /* Closed markets: no order form. */
  if (m.status === 'wait')
    return (
      <div className="oc-stack">
        <div className="oc-tx"><span className="oc-tx__ic oc-tx__ic--wait"><Icon name="clock" size={30} /></span>
          <h3 className="oc-display oc-h3" style={{ margin: 0 }}>Orders are closed</h3>
          <p className="oc-small oc-muted" style={{ margin: 0 }}>This market is waiting for its result. {m.announceInH !== undefined ? `Expected ${dateTime(inH(m.announceInH))}.` : 'No announcement time has been published.'}</p>
        </div>
        <PoolMeter yes={m.yes} no={m.no} />
        <div className="oc-alert oc-alert--info"><Icon name="info" size={18} /><span>After the result is confirmed, winners can claim from the Wallet. If the market is cancelled, every address gets its stake back.</span></div>
      </div>
    )
  if (m.status === 'resolved') {
    const win = m.outcome === 'void' ? null : m.outcome
    return (
      <div className="oc-stack">
        <div className="oc-tx"><span className={`oc-tx__ic ${win === 'no' ? 'oc-tx__ic--err' : win ? 'oc-tx__ic--ok' : 'oc-tx__ic--wait'}`}><Icon name={win === 'no' ? 'no' : win ? 'yes' : 'info'} size={30} /></span>
          <h3 className="oc-display oc-h2" style={{ margin: 0 }}>{win ? `Resolved ${win.toUpperCase()}` : 'Market cancelled'}</h3>
          <p className="oc-small oc-muted" style={{ margin: 0 }}>{m.resolvedNote}</p>
        </div>
        <PoolMeter yes={m.yes} no={m.no} />
        <button className="oc-btn oc-btn--ghost oc-btn--block" onClick={() => (account ? s.toast(mine ? 'Claim started (demo)' : 'You have no position in this market', 'info') : s.openConnect())}>
          {account ? (m.outcome === 'void' ? 'Claim refund' : 'Claim winnings') : 'Connect to check your position'}
        </button>
      </div>
    )
  }

  /* Transaction states */
  if (step === 'signing' || step === 'confirming')
    return (
      <div className="oc-tx" role="status" aria-live="polite">
        <span className="oc-tx__ic oc-tx__ic--wait"><Icon name="spinner" size={30} className="oc-spin" /></span>
        <h3 className="oc-display oc-h3" style={{ margin: 0 }}>{step === 'signing' ? (account?.kind === 'google' ? 'Approve with your passkey' : 'Confirm in your wallet') : 'Confirming on Arc'}</h3>
        <p className="oc-small oc-muted" style={{ margin: 0 }}>{usd2(amount)} USDC on {side?.toUpperCase()}. Do not close this window.</p>
        <div className="oc-trail">
          <div className="done"><i><Icon name="check" size={12} /></i>Order reviewed</div>
          <div className={step === 'signing' ? 'now' : 'done'}><i>{step === 'signing' ? '·' : <Icon name="check" size={12} />}</i>Signature</div>
          <div className={step === 'confirming' ? 'now' : ''}><i>{step === 'confirming' ? '·' : ''}</i>Confirmation on Arc</div>
        </div>
      </div>
    )
  if (step === 'success')
    return (
      <div className="oc-tx">
        <span className="oc-tx__ic oc-tx__ic--ok"><Icon name="yes" size={32} /></span>
        <h3 className="oc-display oc-h2" style={{ margin: 0 }}>Order placed</h3>
        <p className="oc-small oc-muted" style={{ margin: 0 }}>{usd2(amount)} USDC on {side?.toUpperCase()} joined the pool.</p>
        <dl className="oc-rows" style={{ width: '100%' }}>
          <div><dt>Est. payout if {side?.toUpperCase()} wins</dt><dd>{usd2(payout)} USDC</dd></div>
          <div><dt>Transaction (demo)</dt><dd>{DEMO_HASH} <Icon name="external" size={14} style={{ verticalAlign: '-2px' }} /></dd></div>
        </dl>
        <button className="oc-btn oc-btn--primary oc-btn--block" onClick={() => { s.setOrderStep('edit'); s.setDraft({ side: null, amount: '' }); onDone?.() }}>Done</button>
      </div>
    )
  if (step === 'failed' || step === 'rejected')
    return (
      <div className="oc-tx">
        <span className="oc-tx__ic oc-tx__ic--err"><Icon name={step === 'failed' ? 'warn' : 'close'} size={30} /></span>
        <h3 className="oc-display oc-h3" style={{ margin: 0 }}>{step === 'failed' ? 'Transaction failed' : 'Request cancelled'}</h3>
        <p className="oc-small oc-muted" style={{ margin: 0 }}>{step === 'failed' ? 'The network rejected the order. No USDC was spent. Your selection is still saved.' : 'You declined the request in your wallet. Nothing was sent.'}</p>
        <button className="oc-btn oc-btn--primary oc-btn--block" onClick={() => s.submitOrder()}>Try again</button>
        <button className="oc-btn oc-btn--ghost oc-btn--block" onClick={() => s.setOrderStep('edit')}>Edit order</button>
      </div>
    )

  /* Review */
  if (step === 'review' && side && amount)
    return (
      <div className="oc-stack">
        <div className="oc-eyebrow">Review order</div>
        <p style={{ margin: 0, fontFamily: 'var(--oc-font-display)', fontWeight: 600, fontSize: 17, lineHeight: 1.25 }}>{m.question}</p>
        <dl className="oc-rows">
          <div><dt>Your pick</dt><dd><span className={`oc-status oc-status--${side}`}>{side.toUpperCase()}</span></dd></div>
          <div><dt>USDC joining the pool</dt><dd>{usd2(amount)}</dd></div>
          <div><dt>Network fee (est.)</dt><dd>{usd2(NETWORK_FEE)}</dd></div>
          <div className="total"><dt>Total spend</dt><dd>{usd2(total)} USDC</dd></div>
        </dl>
        <div className="oc-win"><span>Est. payout if {side.toUpperCase()} wins</span><b>{usd2(payout)}</b></div>
        <p className="oc-note" style={{ margin: 0 }}>Estimate only. Other orders change the pool until it closes. If your side loses, your USDC is not returned. Paying from {account?.kind === 'google' ? 'your in-app wallet' : 'your EVM wallet'} {short(account?.address ?? '')}.</p>
        <button className="oc-btn oc-btn--primary oc-btn--lg oc-btn--block" onClick={() => s.submitOrder()}>Confirm order</button>
        <button className="oc-btn oc-btn--ghost oc-btn--block" onClick={() => s.setOrderStep('edit')}>Back</button>
      </div>
    )

  /* Edit */
  return (
    <div className="oc-stack">
      <div className="oc-between"><div className="oc-eyebrow">Place an order</div><span className="oc-small oc-muted oc-data">Pool {usd(poolOf(m), 0)} USDC</span></div>
      <div className="oc-side" role="radiogroup" aria-label="Pick YES or NO">
        {(['yes', 'no'] as const).map((k) => (
          <button key={k} className={k === 'yes' ? 'y' : 'n'} role="radio" aria-checked={side === k} onClick={() => s.setDraft({ side: k })}>
            <b><Icon name={k} size={20} />{k.toUpperCase()}</b>
            <span>{poolOf(m) === 0 ? 'No orders yet' : `${Math.round(((k === 'yes' ? m.yes : m.no) / poolOf(m)) * 100)}% of pool`}</span>
          </button>
        ))}
      </div>
      <label className="oc-field">
        <span className="oc-eyebrow">Amount</span>
        <div className="oc-amount">
          <input inputMode="decimal" placeholder="0.00" value={draft.amount} aria-label="USDC amount"
            onChange={(e) => /^\d*\.?\d{0,6}$/.test(e.target.value) && s.setDraft({ amount: e.target.value })} />
          <b>USDC</b>
        </div>
      </label>
      <div className="oc-quick">
        {QUICK.map((q) => <button key={q} onClick={() => s.setDraft({ amount: String(q) })}>{q}</button>)}
        {account && <button onClick={() => s.setDraft({ amount: String(Math.max(0, Math.floor((balance - NETWORK_FEE) * 100) / 100)) })}>Max</button>}
      </div>
      <div className="oc-small oc-muted">{account ? <>Balance <span className="oc-data" style={{ color: 'var(--oc-ivory)' }}>{usd2(balance)} USDC</span> on Arc</> : 'Connect later. Your pick and amount are kept.'}</div>
      {tooLow && <div className="oc-alert oc-alert--err"><Icon name="warn" size={18} />Minimum order is {m.minOrder} USDC.</div>}
      {broke && <div className="oc-alert oc-alert--err"><Icon name="warn" size={18} />Not enough USDC. You need {usd2(total)} including the network fee. Deposit in Wallet.</div>}
      {side && amount > 0 && !tooLow && (
        <div className="oc-win"><span>Est. payout if {side.toUpperCase()} wins</span><b>{usd2(payout)}</b></div>
      )}
      <button className="oc-btn oc-btn--primary oc-btn--lg oc-btn--block" disabled={!ready} onClick={() => (account ? s.setOrderStep('review') : s.openConnect('review'))}>
        {account ? 'Review order' : 'Connect to review order'}
      </button>
    </div>
  )
}
