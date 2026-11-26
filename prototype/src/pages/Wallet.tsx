import { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { DEMO_ADDRESS, NETWORK_FEE, ago, short, usd2 } from '../data'
import { Icon, type IconName } from '../icons'
import { useStore } from '../store'
import { DemoTag, Overlay, SectionHead } from '../ui'

const KIND_ICON: Record<string, IconName> = { deposit: 'deposit', send: 'send', order: 'yes', claim: 'pool' }

export default function Wallet() {
  const s = useStore()
  const [dep, setDep] = useState(false)
  const [send, setSend] = useState(false)

  if (!s.account)
    return (
      <div className="oc-stack">
        <h1 className="oc-display oc-h1" style={{ margin: 0 }}>Wallet</h1>
        <div className="oc-empty">
          <Icon name="wallet" size={32} />
          <b style={{ color: 'var(--oc-ivory)', fontSize: 18 }}>Connect to see your USDC</b>
          <span className="oc-small">Your balance, deposits, sends and order history live here.</span>
          <button className="oc-btn oc-btn--primary" onClick={() => s.openConnect()}>Connect</button>
        </div>
      </div>
    )

  return (
    <div className="oc-stack">
      <div className="oc-row"><h1 className="oc-display oc-h1" style={{ margin: 0 }}>Wallet</h1><DemoTag /></div>
      <div className="oc-wallet">
        <div className="oc-stack">
          <div className="oc-balance">
            <div className="oc-between"><span className="oc-eyebrow">USDC balance</span><span className="oc-net"><i />Arc</span></div>
            <div className="oc-balance__n">{usd2(s.balance)}<small>USDC</small></div>
            <div className="oc-small oc-muted">{s.account.kind === 'google' ? 'In-app wallet · passkey' : 'EVM wallet'} · <span className="oc-data">{short(s.account.address)}</span></div>
            <div className="oc-row" style={{ flexWrap: 'nowrap' }}>
              <button className="oc-btn oc-btn--primary" style={{ flex: 1 }} onClick={() => setDep(true)}><Icon name="deposit" size={18} />Deposit</button>
              <button className="oc-btn oc-btn--ghost" style={{ flex: 1 }} onClick={() => setSend(true)}><Icon name="send" size={18} />Send</button>
            </div>
          </div>
          <button className="oc-btn oc-btn--ghost oc-btn--sm" onClick={s.disconnect}>Disconnect</button>
        </div>
        <section className="oc-stack">
          <SectionHead kicker="Activity" title="History" />
          <ul className="oc-hist">
            {s.history.map((t) => (
              <li key={t.id}>
                <span className="ic"><Icon name={KIND_ICON[t.kind]} size={20} /></span>
                <span><b style={{ fontWeight: 500 }}>{t.label}</b><small>{t.at === 0 ? 'Just now' : ago(t.at)} · {t.status === 'confirmed' ? 'Confirmed on Arc' : 'Pending'}</small></span>
                <span className={`amt ${t.amount > 0 ? 'in' : ''}`}>{t.amount > 0 ? '+' : '−'}{usd2(Math.abs(t.amount))}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      {dep && <Deposit onClose={() => setDep(false)} />}
      {send && <Send onClose={() => setSend(false)} />}
    </div>
  )
}

function Deposit({ onClose }: { onClose: () => void }) {
  const s = useStore()
  const [copied, setCopied] = useState(false)
  const address = s.account?.address ?? DEMO_ADDRESS
  const copy = async () => {
    try { await navigator.clipboard.writeText(address) } catch { /* clipboard may be blocked in a frame */ }
    setCopied(true)
    s.toast('Address copied', 'ok')
    setTimeout(() => setCopied(false), 1800)
  }
  return (
    <Overlay title="Deposit USDC" onClose={onClose}>
      <div className="oc-stack">
        <div className="oc-between"><span className="oc-eyebrow">Network</span><span className="oc-net"><i />Arc</span></div>
        <div className="oc-qr"><QRCodeSVG value={address} size={168} level="M" fgColor="#061219" bgColor="#f2eee3" /></div>
        <div className="oc-addr"><code>{address}</code>
          <button className="oc-btn oc-btn--ghost oc-btn--sm" onClick={() => void copy()}><Icon name={copied ? 'check' : 'copy'} size={16} />{copied ? 'Copied' : 'Copy'}</button></div>
        <div className="oc-alert oc-alert--warn"><Icon name="warn" size={18} /><span>Send only USDC on Arc to this address. Other tokens or networks can be lost for good.</span></div>
        <div className="oc-note">Demo address, shown only to design the screen.</div>
        <button className="oc-btn oc-btn--ghost oc-btn--block" onClick={() => { s.credit(50, 'Deposit from Arc (demo)', 'deposit'); s.toast('+50.00 USDC received (demo)', 'ok'); onClose() }}>Demo: simulate a deposit</button>
      </div>
    </Overlay>
  )
}

type SendStep = 'edit' | 'review' | 'signing' | 'confirming' | 'success' | 'failed' | 'rejected'
function Send({ onClose }: { onClose: () => void }) {
  const s = useStore()
  const [to, setTo] = useState('')
  const [amt, setAmt] = useState('')
  const [step, setStep] = useState<SendStep>('edit')
  const n = Number(amt)
  const validAddr = /^0x[a-fA-F0-9]{40}$/.test(to)
  const self = validAddr && to.toLowerCase() === s.account?.address.toLowerCase()
  const total = n + NETWORK_FEE
  const broke = n > 0 && total > s.balance
  const ok = validAddr && !self && n > 0 && !broke

  useEffect(() => {
    if (step === 'signing') {
      const t = setTimeout(() => setStep(s.sim === 'rejected' ? 'rejected' : 'confirming'), 1400)
      return () => clearTimeout(t)
    }
    if (step === 'confirming') {
      const t = setTimeout(() => {
        if (s.sim === 'failed') return setStep('failed')
        s.debit(n + NETWORK_FEE, `Sent to ${short(to)}`, 'send')
        setStep('success')
      }, 1800)
      return () => clearTimeout(t)
    }
  }, [step])

  return (
    <Overlay title="Send USDC" onClose={onClose}>
      {step === 'edit' && (
        <div className="oc-stack">
          <label className="oc-field"><span className="oc-eyebrow">Recipient address on Arc</span>
            <input className="oc-input oc-data" placeholder="0x…" value={to} onChange={(e) => setTo(e.target.value.trim())} aria-invalid={Boolean(to) && (!validAddr || self)} /></label>
          {to && !validAddr && <div className="oc-alert oc-alert--err"><Icon name="warn" size={18} />Enter a full 42-character address starting with 0x.</div>}
          {self && <div className="oc-alert oc-alert--err"><Icon name="warn" size={18} />That is your own address.</div>}
          <label className="oc-field"><span className="oc-eyebrow">Amount</span>
            <div className="oc-amount"><input inputMode="decimal" placeholder="0.00" value={amt} aria-label="USDC amount" onChange={(e) => /^\d*\.?\d{0,6}$/.test(e.target.value) && setAmt(e.target.value)} /><b>USDC</b></div></label>
          <div className="oc-quick"><button onClick={() => setAmt(String(Math.max(0, Math.floor((s.balance - NETWORK_FEE) * 100) / 100)))}>Max</button></div>
          <div className="oc-small oc-muted">Balance <span className="oc-data" style={{ color: 'var(--oc-ivory)' }}>{usd2(s.balance)} USDC</span></div>
          {broke && <div className="oc-alert oc-alert--err"><Icon name="warn" size={18} />Not enough USDC for the amount plus the network fee.</div>}
          <button className="oc-btn oc-btn--primary oc-btn--lg oc-btn--block" disabled={!ok} onClick={() => setStep('review')}>Review send</button>
        </div>
      )}
      {step === 'review' && (
        <div className="oc-stack">
          <dl className="oc-rows">
            <div><dt>To</dt><dd>{short(to)}</dd></div>
            <div><dt>Network</dt><dd>Arc</dd></div>
            <div><dt>Amount</dt><dd>{usd2(n)} USDC</dd></div>
            <div><dt>Network fee (est.)</dt><dd>{usd2(NETWORK_FEE)} USDC</dd></div>
            <div className="total"><dt>Total spend</dt><dd>{usd2(total)} USDC</dd></div>
          </dl>
          <p className="oc-note" style={{ margin: 0 }}>Transfers on Arc cannot be reversed. Check the address.</p>
          <button className="oc-btn oc-btn--primary oc-btn--lg oc-btn--block" onClick={() => setStep('signing')}>Confirm send</button>
          <button className="oc-btn oc-btn--ghost oc-btn--block" onClick={() => setStep('edit')}>Back</button>
        </div>
      )}
      {(step === 'signing' || step === 'confirming') && (
        <div className="oc-tx" role="status"><span className="oc-tx__ic oc-tx__ic--wait"><Icon name="spinner" size={30} className="oc-spin" /></span>
          <h3 className="oc-display oc-h3" style={{ margin: 0 }}>{step === 'signing' ? (s.account?.kind === 'google' ? 'Approve with your passkey' : 'Confirm in your wallet') : 'Confirming on Arc'}</h3>
          <p className="oc-small oc-muted" style={{ margin: 0 }}>Sending {usd2(n)} USDC to {short(to)}.</p></div>
      )}
      {step === 'success' && (
        <div className="oc-tx"><span className="oc-tx__ic oc-tx__ic--ok"><Icon name="yes" size={32} /></span>
          <h3 className="oc-display oc-h2" style={{ margin: 0 }}>Sent</h3>
          <p className="oc-small oc-muted" style={{ margin: 0 }}>{usd2(n)} USDC is on its way to {short(to)}. Transaction (demo): 0xDEMO51b2…e7a0</p>
          <button className="oc-btn oc-btn--primary oc-btn--block" onClick={onClose}>Done</button></div>
      )}
      {(step === 'failed' || step === 'rejected') && (
        <div className="oc-tx"><span className="oc-tx__ic oc-tx__ic--err"><Icon name="warn" size={30} /></span>
          <h3 className="oc-display oc-h3" style={{ margin: 0 }}>{step === 'failed' ? 'Send failed' : 'Request cancelled'}</h3>
          <p className="oc-small oc-muted" style={{ margin: 0 }}>{step === 'failed' ? 'The network rejected the transfer. No USDC left your wallet.' : 'You declined the request. Nothing was sent.'}</p>
          <button className="oc-btn oc-btn--primary oc-btn--block" onClick={() => setStep('signing')}>Try again</button>
          <button className="oc-btn oc-btn--ghost oc-btn--block" onClick={() => setStep('edit')}>Edit</button></div>
      )}
    </Overlay>
  )
}
