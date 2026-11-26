import { useEffect, useState } from 'react'
import ConnectModal from './ConnectModal'
import { short, usd2 } from './data'
import { Icon, Logo, type IconName } from './icons'
import { StoreProvider, useStore, type Page, type Sim } from './store'
import { DemoTag, FrameCtx, Toasts } from './ui'
import Home from './pages/Home'
import Markets from './pages/Markets'
import MarketDetail from './pages/MarketDetail'
import Wallet from './pages/Wallet'
import System from './pages/System'

const NAV: { page: Page; label: string; icon: IconName }[] = [
  { page: 'home', label: 'Home', icon: 'home' },
  { page: 'markets', label: 'Markets', icon: 'markets' },
  { page: 'wallet', label: 'Wallet', icon: 'wallet' },
]
const activeNav = (p: Page): Page => (p === 'detail' ? 'markets' : p)

function ConnectButton({ small = false }: { small?: boolean }) {
  const s = useStore()
  if (!s.account)
    return <button className={`oc-btn oc-btn--primary ${small ? 'oc-btn--sm' : ''}`} onClick={() => s.openConnect()}>Connect</button>
  return (
    <button className="oc-btn oc-btn--ghost oc-btn--sm" onClick={() => s.go('wallet')} aria-label="Open wallet">
      <Icon name={s.account.kind === 'google' ? 'passkey' : 'evm'} size={16} />
      <span className="oc-data">{usd2(s.balance)}</span>
      {!small && <span className="oc-muted oc-data">{short(s.account.address)}</span>}
    </button>
  )
}

function Screen() {
  const s = useStore()
  return (
    <div className="oc-scroll">
      <div className="oc-shell">
        <div className="oc-board-bg" />
        <header className="oc-top">
          <div className="oc-row" style={{ gap: 28 }}>
            <button className="oc-logo" onClick={() => s.go('home')} aria-label="Outcome home"><Logo />Outcome</button>
            <nav className="oc-nav" aria-label="Primary">
              {NAV.map((n) => <button key={n.page} aria-current={activeNav(s.page) === n.page ? 'page' : undefined} onClick={() => s.go(n.page)}>{n.label}</button>)}
            </nav>
          </div>
          <div className="oc-row"><DemoTag /><ConnectButton /></div>
        </header>
        <header className="oc-mtop">
          <button className="oc-logo" onClick={() => s.go('home')} aria-label="Outcome home"><Logo size={26} />Outcome</button>
          <ConnectButton small />
        </header>
        <main className="oc-main">
          {s.page === 'home' && <Home />}
          {s.page === 'markets' && <Markets />}
          {s.page === 'detail' && <MarketDetail />}
          {s.page === 'wallet' && <Wallet />}
          {s.page === 'system' && <System />}
        </main>
        <nav className="oc-bottom" aria-label="Primary">
          {NAV.map((n) => (
            <button key={n.page} aria-current={activeNav(s.page) === n.page ? 'page' : undefined} onClick={() => s.go(n.page)}><Icon name={n.icon} size={22} />{n.label}</button>
          ))}
        </nav>
      </div>
    </div>
  )
}

function Frame({ className, style }: { className: string; style?: React.CSSProperties }) {
  const [host, setHost] = useState<HTMLElement | null>(null)
  return (
    <div ref={setHost} className={className} style={style}>
      <FrameCtx.Provider value={host}>
        <Screen />
        <ConnectModal />
        <Toasts />
      </FrameCtx.Provider>
    </div>
  )
}

function Controls() {
  const s = useStore()
  const sims: [Sim, string][] = [['success', 'Succeeds'], ['rejected', 'Cancelled in wallet'], ['failed', 'Fails']]
  return (
    <div className="pt-row" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
      <div className="pt-seg" aria-label="Jump to screen">
        {([['home', 'Home'], ['markets', 'Markets'], ['detail', 'Detail'], ['wallet', 'Wallet'], ['system', 'Kit']] as [Page, string][]).map(([p, l]) => (
          <button key={p} aria-pressed={s.page === p} onClick={() => s.go(p, p === 'detail' ? s.marketId : undefined)}>{l}</button>
        ))}
      </div>
      <div className="pt-seg" aria-label="Account state">
        <button aria-pressed={!s.account} onClick={s.disconnect}>Guest</button>
        <button aria-pressed={s.account?.kind === 'evm'} onClick={() => s.connect('evm')}>EVM</button>
        <button aria-pressed={s.account?.kind === 'google'} onClick={() => s.connect('google')}>Google</button>
      </div>
      <div className="pt-seg" aria-label="Next transaction result">
        {sims.map(([k, l]) => <button key={k} aria-pressed={s.sim === k} onClick={() => s.setSim(k)}>{l}</button>)}
      </div>
    </div>
  )
}

export default function App() {
  const params = new URLSearchParams(location.search)
  const [view, setView] = useState<'desktop' | 'mobile'>(params.get('view') === 'mobile' ? 'mobile' : 'desktop')
  const [zoom, setZoom] = useState(1)
  const hash = location.hash.replace('#', '') as Page
  const initial: Page = ['home', 'markets', 'detail', 'wallet', 'system'].includes(hash) ? hash : 'home'

  useEffect(() => {
    const fit = () => setZoom(Math.min(1, (window.innerWidth - 24) / 1440))
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  return (
    <div className="pt-body">
      <StoreProvider initialPage={initial}>
        <div className="pt-bar">
          <h1><Logo size={20} />Outcome prototype <span className="oc-demo">Demo data</span></h1>
          <Controls />
          <div className="pt-seg" aria-label="Frame">
            <button aria-pressed={view === 'desktop'} onClick={() => setView('desktop')}>Desktop 1440</button>
            <button aria-pressed={view === 'mobile'} onClick={() => setView('mobile')}>Mobile 390</button>
          </div>
        </div>
        <div className="pt-stage">
          {view === 'desktop' ? (
            <Frame className="oc-frame oc-root pt-device" style={{ width: 1440, height: 900, zoom }} />
          ) : (
            <Frame className="oc-frame oc-root pt-device pt-device--mobile" />
          )}
        </div>
        <p className="pt-note">All markets, pools, balances, addresses and transactions are invented for design review. Use the controls above to switch screen, account state and the result of the next transaction. Click a market card to open it, or Quick view to peek.</p>
      </StoreProvider>
    </div>
  )
}
