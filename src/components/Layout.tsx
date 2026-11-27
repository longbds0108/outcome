import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useDisconnect, useSwitchChain } from 'wagmi'
import { Icon, Logo, type IconName } from '@/components/icons'
import { useConnect } from '@/components/ConnectModal'
import { useIsOperator } from '@/hooks/useIsAdmin'
import { useUsdcBalance } from '@/hooks/useUsdc'
import { useActiveWallet, useWrongChain } from '@/wallet/ActiveWallet'
import { useEmbeddedWallet } from '@/wallet/EmbeddedWallet'
import { CHAIN_ID, CHAIN_NAME } from '@/config/network'
import { formatUsdc, shortAddress } from '@/lib/format'

interface NavItem { to: string; label: string; icon: IconName; end?: boolean }

const DESKTOP_NAV: NavItem[] = [
  { to: '/markets', label: 'Markets', icon: 'markets' },
  { to: '/positions', label: 'My positions', icon: 'portfolio' },
  { to: '/wallet', label: 'Wallet', icon: 'wallet' },
]
const MOBILE_NAV: NavItem[] = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/markets', label: 'Markets', icon: 'markets' },
  { to: '/positions', label: 'Positions', icon: 'portfolio' },
  { to: '/wallet', label: 'Wallet', icon: 'wallet' },
]
const ADMIN: NavItem = { to: '/admin', label: 'Admin', icon: 'passkey' }

/** Disconnects whichever wallet is active (EVM or in-app). */
export function useLeave() {
  const wallet = useActiveWallet()
  const { disconnect } = useDisconnect()
  const embedded = useEmbeddedWallet()
  return () => (wallet.kind === 'evm' ? disconnect() : embedded.deactivate())
}

function AccountMenu() {
  const wallet = useActiveWallet()
  const leave = useLeave()
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const embedded = wallet.kind === 'embedded'
  return (
    <div className="oc-menu-wrap" ref={wrap}>
      <button className="oc-account-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} aria-label="Account menu">
        <span className="oc-avatar"><Icon name={embedded ? 'passkey' : 'evm'} size={16} /></span>
        <span className="oc-mono oc-hide-sm">{shortAddress(wallet.address)}</span>
        <Icon name="chevron" size={16} />
      </button>
      {open && (
        <div className="oc-menu" role="menu" onClick={() => setOpen(false)}>
          <div className="oc-menu__head">
            <span className="oc-xs oc-muted">{embedded ? 'In-app wallet · Google' : 'EVM wallet'}</span>
            <span className="oc-mono">{shortAddress(wallet.address)}</span>
            <span className="oc-net" style={{ justifySelf: 'start', marginTop: 4 }}><i />{CHAIN_NAME}</span>
          </div>
          <Link to="/wallet" role="menuitem"><Icon name="wallet" size={18} />Wallet</Link>
          <Link to="/positions" role="menuitem"><Icon name="portfolio" size={18} />My positions</Link>
          <button className="oc-menu__item" role="menuitem" onClick={leave}><Icon name="logout" size={18} />Disconnect</button>
        </div>
      )}
    </div>
  )
}

function WalletArea() {
  const wallet = useActiveWallet()
  const wrongChain = useWrongChain()
  const { open } = useConnect()
  const { switchChain, isPending } = useSwitchChain()
  const { data: balance } = useUsdcBalance(wallet.address)

  if (!wallet.address) return <button className="oc-btn oc-btn--primary oc-btn--sm" onClick={open}>Get started</button>
  if (wrongChain) {
    return <button className="oc-btn oc-btn--secondary oc-btn--sm" disabled={isPending} onClick={() => switchChain({ chainId: CHAIN_ID })}><Icon name="swap" size={16} />Switch to {CHAIN_NAME}</button>
  }
  return (
    <>
      <Link to="/wallet" className="oc-balance-chip" aria-label="USDC balance, open wallet">
        {balance === undefined ? '…' : formatUsdc(balance, 2, true)} <small>USDC</small>
      </Link>
      <AccountMenu />
    </>
  )
}

export default function Layout() {
  const isAdmin = useIsOperator()
  const { pathname } = useLocation()
  const nav = isAdmin ? [...DESKTOP_NAV, ADMIN] : DESKTOP_NAV
  // The market page has its own fixed order bar on mobile, so the tab bar steps aside there.
  const onDetail = /^\/markets\/[^/]+$/.test(pathname)

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])

  return (
    <div className="oc-shell">
      <a href="#main" className="oc-skip">Skip to content</a>
      <header className="oc-header">
        <div className="oc-container">
          <div className="oc-header__left">
            <NavLink to="/" className="oc-logo" aria-label="Outcome home"><Logo size={26} />Outcome</NavLink>
            <nav className="oc-nav" aria-label="Primary">
              {nav.map((n) => <NavLink key={n.to} to={n.to} end={n.end}>{n.label}</NavLink>)}
            </nav>
          </div>
          <div className="oc-header__right"><WalletArea /></div>
        </div>
      </header>

      <main id="main" className={`oc-main ${onDetail ? 'oc-main--cta' : ''}`}>
        <div className="oc-container">
          <Outlet />
          <footer className="oc-footer">
            <span className="oc-net"><i />{CHAIN_NAME}</span>
            <span>Paid in USDC. No platform fee. The network fee is shown before every transaction.</span>
          </footer>
        </div>
      </main>

      {!onDetail && (
        <nav className="oc-tabbar" aria-label="Primary">
          {(isAdmin ? [...MOBILE_NAV, ADMIN] : MOBILE_NAV).map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}><Icon name={n.icon} size={22} />{n.label}</NavLink>
          ))}
        </nav>
      )}
    </div>
  )
}
