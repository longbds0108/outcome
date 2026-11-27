import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useDisconnect } from 'wagmi'
import { useConnectModal as useRainbowConnect } from '@rainbow-me/rainbowkit'
import { GoogleMark, Icon } from '@/components/icons'
import { Overlay } from '@/components/ui'
import { useOrderDraft } from '@/order/draft'
import { parseUsdcInput, formatUsdc } from '@/lib/format'
import { useActiveWallet } from '@/wallet/ActiveWallet'
import { useEmbeddedWallet } from '@/wallet/EmbeddedWallet'

const Ctx = createContext<{ open: () => void } | null>(null)

/** One connect box for the whole app, opened from the header, empty states and the order panel. */
export function ConnectProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false)
  const open = useCallback(() => setOpen(true), [])
  return (
    <Ctx.Provider value={{ open }}>
      {children}
      {isOpen && <ConnectModal onClose={() => setOpen(false)} />}
    </Ctx.Provider>
  )
}

export function useConnect() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useConnect must be used inside ConnectProvider')
  return ctx
}

type Step = 'choose' | 'google'

/** Two paths: an EVM wallet (RainbowKit) or Google sign-in plus a passkey for an in-app wallet. */
function ConnectModal({ onClose }: { onClose: () => void }) {
  const wallet = useActiveWallet()
  const e = useEmbeddedWallet()
  const { disconnect } = useDisconnect()
  const { openConnectModal } = useRainbowConnect()
  const { draft } = useOrderDraft()
  const [step, setStep] = useState<Step>(e.session ? 'google' : 'choose')
  const [startAddress] = useState(wallet.address)

  // Close once a wallet becomes active (either path).
  useEffect(() => {
    if (wallet.address && wallet.address !== startAddress) onClose()
  }, [wallet.address, startAddress, onClose])

  const draftAmount = parseUsdcInput(draft.amount)
  const saved = draft.side && draftAmount !== undefined ? { side: draft.side === 1 ? 'YES' : 'NO', amount: draftAmount } : undefined

  const blocked = !e.passkeysConfigured
    ? 'In-app wallets need VITE_CLIENT_KEY (Circle Console, Client Keys) in .env.'
    : e.googleConfigured === false
      ? 'Google sign-in needs GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and SESSION_SECRET on the server.'
      : undefined

  // The in-app wallet takes over from any connected EVM wallet.
  const withPasskey = (action: () => Promise<void>) => {
    disconnect()
    void action()
  }

  return (
    <Overlay kind="modal" title={step === 'choose' ? 'Get started' : 'Continue with Google'} onClose={onClose}>
      <div className="oc-stack">
        {saved && step === 'choose' && (
          <div className="oc-alert oc-alert--info">
            <Icon name="info" size={18} />
            <span>Your pick is saved: <b>{saved.side}</b> · <span className="oc-num">{formatUsdc(saved.amount, 2, true)}</span> USDC. You continue to Review position after you connect.</span>
          </div>
        )}
        {step !== 'choose' && <button className="oc-crumb" onClick={() => setStep('choose')}><Icon name="back" size={16} /> Back</button>}

        {step === 'choose' && (
          <>
            <button
              className="oc-option"
              onClick={() => {
                onClose()
                openConnectModal?.()
              }}
            >
              <span className="oc-option__ic"><Icon name="evm" size={22} /></span>
              <span><b>Connect wallet</b><small>MetaMask, Coinbase Wallet or another EVM wallet</small></span>
              <Icon name="next" size={18} />
            </button>
            <button className="oc-option" onClick={() => setStep('google')}>
              <span className="oc-option__ic" style={{ background: '#fff' }}><GoogleMark /></span>
              <span><b>Continue with Google</b><small>Get an in-app wallet secured by a passkey. No extension needed.</small></span>
              <Icon name="next" size={18} />
            </button>
            <p className="oc-note">You can browse markets and read the rules without connecting. Outcome never holds your keys.</p>
          </>
        )}

        {step === 'google' && (
          <>
            <div className="oc-steps"><i className="on" /><i className={e.session ? 'on' : ''} /></div>
            {blocked ? (
              <div className="oc-alert oc-alert--warn"><Icon name="warn" size={18} /><span>{blocked}</span></div>
            ) : !e.session ? (
              <>
                <p className="oc-small oc-muted" style={{ margin: 0 }}>Step 1 of 2. Sign in so we can link an in-app wallet to your account.</p>
                <button className="oc-option" onClick={e.signInWithGoogle}>
                  <span className="oc-option__ic" style={{ background: '#fff' }}><GoogleMark /></span>
                  <span><b>Sign in with Google</b><small>Opens a Google window</small></span>
                </button>
              </>
            ) : e.busy ? (
              <div className="oc-tx" role="status">
                <span className="oc-tx__ic oc-tx__ic--wait"><Icon name="spinner" size={30} className="oc-spin" /></span>
                <h3 className="oc-h3">{e.linkedAddress ? 'Opening your wallet' : 'Creating your wallet'}</h3>
                <p className="oc-small oc-muted" style={{ margin: 0 }}>Follow the prompt from your device.</p>
              </div>
            ) : (
              <>
                <div className="oc-tx">
                  <span className="oc-tx__ic oc-tx__ic--wait"><Icon name="passkey" size={30} /></span>
                  <h3 className="oc-h3">{e.linkedAddress ? 'Open your wallet' : 'Set up your passkey'}</h3>
                  <p className="oc-small oc-muted" style={{ margin: 0 }}>
                    Step 2 of 2. {e.linkedAddress
                      ? 'Approve with the passkey you created for this account.'
                      : 'Your device creates a passkey. You use Face ID, a fingerprint or your PIN to approve every transaction.'}
                  </p>
                </div>
                <button className="oc-btn oc-btn--primary oc-btn--block" onClick={() => withPasskey(e.linkedAddress ? e.openWallet : e.createWallet)}>
                  {e.linkedAddress ? 'Open wallet with passkey' : 'Create passkey'}
                </button>
                <div className="oc-between oc-small oc-muted">
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Signed in as {e.session.email ?? e.session.name}</span>
                  <button className="oc-link oc-link--quiet" onClick={e.signOut}>Sign out</button>
                </div>
                <p className="oc-note" style={{ margin: 0 }}>Passkey recovery is not available yet. Use the in-app wallet only for test amounts on Arc Testnet.</p>
              </>
            )}
            {e.error && <div className="oc-alert oc-alert--err"><Icon name="warn" size={18} /><span>{e.error}</span></div>}
          </>
        )}
      </div>
    </Overlay>
  )
}
