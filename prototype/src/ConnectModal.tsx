import { useEffect, useState } from 'react'
import { GoogleMark, Icon, type IconName } from './icons'
import { useStore } from './store'
import { Overlay } from './ui'
import { usd2 } from './data'

type Step = 'choose' | 'evm' | 'evm-busy' | 'google' | 'passkey' | 'passkey-busy'
const WALLETS: { name: string; hint: string; icon: IconName }[] = [
  { name: 'MetaMask', hint: 'Browser extension', icon: 'evm' },
  { name: 'Coinbase Wallet', hint: 'Mobile or extension', icon: 'wallet' },
  { name: 'WalletConnect', hint: 'Scan with any wallet', icon: 'qr' },
]

/** Connect box. Two paths: an EVM wallet (RainbowKit in code) or Google plus a passkey for an in-app wallet. */
export default function ConnectModal() {
  const s = useStore()
  const [step, setStep] = useState<Step>('choose')
  const [picked, setPicked] = useState('')
  const draft = s.draft.side && Number(s.draft.amount) > 0 ? s.draft : null

  useEffect(() => {
    if (step === 'evm-busy') {
      const t = setTimeout(() => s.connect('evm'), 1300)
      return () => clearTimeout(t)
    }
    if (step === 'passkey-busy') {
      const t = setTimeout(() => s.connect('google'), 1500)
      return () => clearTimeout(t)
    }
  }, [step, s.connect])

  if (!s.connectOpen) return null
  const close = () => { setStep('choose'); s.closeConnect() }
  const back = step === 'choose' ? null : () => setStep(step === 'passkey' ? 'google' : 'choose')

  return (
    <Overlay kind="modal" title={step === 'choose' ? 'Connect' : step.startsWith('evm') ? 'Connect EVM wallet' : 'Continue with Google'} onClose={close}>
      <div className="oc-stack">
        {draft && step === 'choose' && (
          <div className="oc-alert oc-alert--info"><Icon name="info" size={18} /><span>Your order is saved: <b>{draft.side?.toUpperCase()}</b> · {usd2(Number(draft.amount))} USDC. It continues to review after you connect.</span></div>
        )}
        {back && <button className="oc-crumb" onClick={back}><Icon name="back" size={16} /> Back</button>}

        {step === 'choose' && (
          <>
            <button className="oc-option" onClick={() => setStep('evm')}>
              <span className="oc-option__ic"><Icon name="evm" size={22} /></span>
              <span><b>Connect EVM wallet</b><small>MetaMask, Coinbase Wallet, WalletConnect</small></span>
            </button>
            <button className="oc-option" onClick={() => setStep('google')}>
              <span className="oc-option__ic" style={{ background: '#fff' }}><GoogleMark /></span>
              <span><b>Continue with Google</b><small>An in-app wallet protected by a passkey. No extension needed.</small></span>
            </button>
            <p className="oc-note" style={{ margin: 0 }}>You can browse markets and read the rules without connecting. Outcome never holds your keys.</p>
          </>
        )}

        {step === 'evm' && (
          <>
            <div className="oc-eyebrow">Choose a wallet</div>
            {WALLETS.map((w) => (
              <button key={w.name} className="oc-option" onClick={() => { setPicked(w.name); setStep('evm-busy') }}>
                <span className="oc-option__ic"><Icon name={w.icon} size={22} /></span>
                <span><b>{w.name}</b><small>{w.hint}</small></span>
              </button>
            ))}
            <p className="oc-note" style={{ margin: 0 }}>If your wallet is on another network, Outcome asks it to switch to Arc.</p>
          </>
        )}

        {step === 'evm-busy' && (
          <div className="oc-tx" role="status"><span className="oc-tx__ic oc-tx__ic--wait"><Icon name="spinner" size={30} className="oc-spin" /></span>
            <h3 className="oc-display oc-h3" style={{ margin: 0 }}>Waiting for {picked}</h3>
            <p className="oc-small oc-muted" style={{ margin: 0 }}>Approve the connection in your wallet.</p></div>
        )}

        {step === 'google' && (
          <>
            <div className="oc-steps"><i className="on" /><i /></div>
            <p className="oc-small oc-muted" style={{ margin: 0 }}>Step 1 of 2. Sign in so we can link an in-app wallet to your account.</p>
            <button className="oc-option" onClick={() => setStep('passkey')}>
              <span className="oc-option__ic" style={{ background: '#fff' }}><GoogleMark /></span>
              <span><b>demo.user@example.com</b><small>Demo account, not a real sign-in</small></span>
            </button>
          </>
        )}

        {step === 'passkey' && (
          <>
            <div className="oc-steps"><i className="on" /><i className="on" /></div>
            <div className="oc-tx"><span className="oc-tx__ic oc-tx__ic--wait"><Icon name="passkey" size={30} /></span>
              <h3 className="oc-display oc-h3" style={{ margin: 0 }}>Set up your passkey</h3>
              <p className="oc-small oc-muted" style={{ margin: 0 }}>Step 2 of 2. Your device creates a passkey. You will use Face ID, a fingerprint or your PIN to approve every transaction.</p></div>
            <button className="oc-btn oc-btn--primary oc-btn--block" onClick={() => setStep('passkey-busy')}>Create passkey</button>
          </>
        )}

        {step === 'passkey-busy' && (
          <div className="oc-tx" role="status"><span className="oc-tx__ic oc-tx__ic--wait"><Icon name="spinner" size={30} className="oc-spin" /></span>
            <h3 className="oc-display oc-h3" style={{ margin: 0 }}>Creating your wallet</h3>
            <p className="oc-small oc-muted" style={{ margin: 0 }}>Follow the prompt from your device.</p></div>
        )}
      </div>
    </Overlay>
  )
}
