import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useReadContract } from 'wagmi'
import { motion } from 'framer-motion'
import { CircleDollarSign, House, Ticket, TrendingUp, Wallet, ShieldCheck, type LucideIcon } from 'lucide-react'
import ConnectMenu from '@/components/ConnectMenu'
import { springs } from '@/components/Sheet'
import { useActiveWallet } from '@/wallet/ActiveWallet'
import { factoryAbi } from '@/contracts/abi'
import { CHAIN_ID, CHAIN_NAME, FACTORY_ADDRESS } from '@/config/network'

export function useIsAdmin(): boolean {
  const { address } = useActiveWallet()
  const { data: owner } = useReadContract({
    address: FACTORY_ADDRESS,
    abi: factoryAbi,
    functionName: 'owner',
    chainId: CHAIN_ID,
    query: { enabled: Boolean(FACTORY_ADDRESS) },
  })
  return Boolean(address && owner && owner.toLowerCase() === address.toLowerCase())
}

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
}

const BASE_ITEMS: NavItem[] = [
  { to: '/', label: 'Trang chủ', icon: House, end: true },
  { to: '/markets', label: 'Thị trường', icon: TrendingUp },
  { to: '/positions', label: 'Vị thế', icon: Ticket },
  { to: '/wallet', label: 'Ví', icon: Wallet },
]
const ADMIN_ITEM: NavItem = { to: '/admin', label: 'Admin', icon: ShieldCheck }

export default function Layout() {
  const isAdmin = useIsAdmin()
  const { pathname } = useLocation()
  const items = isAdmin ? [...BASE_ITEMS, ADMIN_ITEM] : BASE_ITEMS

  return (
    <div className="sp-app relative">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-ink">
        Bỏ qua điều hướng
      </a>

      <header className="sticky top-3 z-30 mx-3 sm:top-4 sm:mx-6">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 bg-[rgba(23,20,27,0.9)] pl-4 pr-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.05)] backdrop-blur-xl sm:h-[68px] sm:pl-5">
          <NavLink to="/" className="flex shrink-0 items-center gap-2.5" aria-label="Outcome, trang chủ">
            <span className="flex size-8 items-center justify-center bg-accent">
              <CircleDollarSign className="size-5 text-accent-ink" />
            </span>
            <span className="display text-xl font-semibold">Outcome</span>
          </NavLink>

          <nav aria-label="Chính" className="hidden items-center gap-0.5 rounded-full p-1 md:flex">
            {items.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `relative flex min-h-9 items-center rounded-full px-4 text-[0.75rem] font-medium uppercase tracking-[0.04em] transition-colors ${isActive ? 'text-[#160d22]' : 'text-ink-2 hover:text-ink'}`}>
                {({ isActive }) => (
                  <>
                    {isActive && <motion.span layoutId="nav-pill" transition={springs.snappy} className="absolute inset-0 rounded-full border border-[rgba(223,195,255,0.78)] shadow-[0_8px_22px_rgba(107,52,175,0.24)]" style={{ background: 'linear-gradient(112deg,#9b5de5,#b78afa)' }} />}
                    <span className="relative">{item.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <ConnectMenu />
        </div>
      </header>

      <main id="main" className="mx-auto max-w-5xl px-4 pb-28 pt-6 md:pb-16 md:pt-8">
        <motion.div key={pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: [0.25, 0.1, 0.25, 1] }}>
          <Outlet />
        </motion.div>
        <footer className="mt-16 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line pt-5 text-xs text-subtle">
          <span className="flex items-center gap-2"><i className="status-dot" /> {CHAIN_NAME}</span>
          <span>Thanh toán bằng USDC, phí nền tảng 0%. Phí mạng được hiển thị riêng trước mỗi giao dịch.</span>
        </footer>
      </main>

      <nav aria-label="Chính (di động)" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-[rgba(23,20,27,0.94)] pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
        <ul className="mx-auto flex max-w-md items-stretch justify-around px-2">
          {items.map((item) => (
            <li key={item.to} className="flex-1">
              <NavLink to={item.to} end={item.end} className={({ isActive }) => `flex min-h-14 flex-col items-center justify-center gap-0.5 text-[0.72rem] font-medium uppercase tracking-[0.04em] transition-colors ${isActive ? 'text-peer' : 'text-subtle'}`}>
                {({ isActive }) => (
                  <>
                    <span className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${isActive ? 'bg-accent text-accent-ink' : ''}`}>
                      <item.icon className="size-[1.125rem]" />
                    </span>
                    {item.label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
