import { useEffect } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAccount, useSwitchChain } from 'wagmi'
import { Icon, Logo, type IconName } from '@/components/icons'
import { useConnect } from '@/components/ConnectModal'
import { useIsAdmin } from '@/hooks/useIsAdmin'
import { useUsdcBalance } from '@/hooks/useUsdc'
import { useActiveWallet } from '@/wallet/ActiveWallet'
import { CHAIN_ID, CHAIN_NAME } from '@/config/network'
import { formatUsdc, shortAddress } from '@/lib/format'

interface NavItem { to: string; label: string; icon: IconName; end?: boolean }

const NAV: NavItem[] = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/markets', label: 'Markets', icon: 'markets' },
  { to: '/positions', label: 'Positions', icon: 'receipt' },
  { to: '/wallet', label: 'Wallet', icon: 'wallet' },
]
const ADMIN: NavItem = { to: '/admin', label: 'Admin', icon: 'passkey' }

function WalletButton({ small = false }: { small?: boolean }) {
  const wallet = useActiveWallet()
  const { open } = useConnect()
  const { chainId } = useAccount()
  const { switchChain, isPending } = useSwitchChain()
  const { data: balance } = useUsdcBalance(wallet.address)

  if (!wallet.address) return <button className={`oc-btn oc-btn--primary ${small ? 'oc-btn--sm' : ''}`} onClick={open}>Connect</button>
  if (wallet.kind === 'evm' && chainId !== CHAIN_ID) {
    return <button className="oc-btn oc-btn--ghost oc-btn--sm" disabled={isPending} onClick={() => switchChain({ chainId: CHAIN_ID })}><Icon name="swap" size={16} />Switch to {CHAIN_NAME}</button>
  }
  return (
    <NavLink to="/wallet" className="oc-btn oc-btn--ghost oc-btn--sm" aria-label="Open wallet">
      <Icon name={wallet.kind === 'embedded' ? 'passkey' : 'evm'} size={16} />
      <span className="oc-data">{balance === undefined ? '…' : formatUsdc(balance, 2, true)}</span>
      {!small && <span className="oc-muted oc-data">{shortAddress(wallet.address)}</span>}
    </NavLink>
  )
}

export default function Layout() {
  const isAdmin = useIsAdmin()
  const { pathname } = useLocation()
  const items = isAdmin ? [...NAV, ADMIN] : NAV

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])

  return (
    <div className="oc-shell">
      <a href="#main" className="oc-skip">Skip to content</a>
      <div className="oc-board-bg" />
      <header className="oc-top">
        <div className="oc-row" style={{ gap: 28, flexWrap: 'nowrap' }}>
          <NavLink to="/" className="oc-logo" aria-label="Outcome home"><Logo />Outcome</NavLink>
          <nav className="oc-nav" aria-label="Primary">
            {items.map((n) => <NavLink key={n.to} to={n.to} end={n.end}>{n.label}</NavLink>)}
          </nav>
        </div>
        <div className="oc-row"><span className="oc-net"><i />{CHAIN_NAME}</span><WalletButton /></div>
      </header>
      <header className="oc-mtop">
        <NavLink to="/" className="oc-logo" aria-label="Outcome home"><Logo size={26} />Outcome</NavLink>
        <WalletButton small />
      </header>

      <main id="main" className="oc-main">
        <Outlet />
        <footer className="oc-footer">
          <span className="oc-net"><i />{CHAIN_NAME}</span>
          <span>Paid in USDC. 0% platform fee. The network fee is shown before every transaction.</span>
        </footer>
      </main>

      <nav className="oc-bottom" aria-label="Primary">
        {items.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end}><Icon name={n.icon} size={22} />{n.label}</NavLink>
        ))}
      </nav>
    </div>
  )
}
