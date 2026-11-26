import { useEffect, useRef, useState } from 'react'
import { useAccount, useDisconnect, useSwitchChain } from 'wagmi'
import { Check, ChevronDown, Copy, ExternalLink, LogOut } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import { TokenUSDC } from '@web3icons/react'
import ConnectSheet from '@/components/ConnectSheet'
import { useActiveWallet } from '@/wallet/ActiveWallet'
import { useEmbeddedWallet } from '@/wallet/EmbeddedWallet'
import { useUsdcBalance } from '@/hooks/useUsdc'
import { CHAIN_ID, CHAIN_NAME, explorerAddress } from '@/config/network'
import { formatUsdc, shortAddress } from '@/lib/format'

export default function ConnectMenu() {
  const wallet = useActiveWallet()
  const embedded = useEmbeddedWallet()
  const { disconnect } = useDisconnect()
  const { chainId } = useAccount()
  const { switchChain, isPending } = useSwitchChain()
  const { data: balance } = useUsdcBalance(wallet.address)
  const [sheet, setSheet] = useState(false)
  const [menu, setMenu] = useState(false)
  const [copied, setCopied] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menu) return
    const onDown = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setMenu(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [menu])

  if (!wallet.address) {
    return (
      <>
        <button className="btn-primary btn-sm" onClick={() => setSheet(true)}>Kết nối</button>
        <ConnectSheet open={sheet} onClose={() => setSheet(false)} />
      </>
    )
  }

  const wrongChain = wallet.kind === 'evm' && chainId !== CHAIN_ID
  const copy = async () => {
    await navigator.clipboard.writeText(wallet.address ?? '')
    setCopied(true)
    toast.success('Đã sao chép địa chỉ')
    setTimeout(() => setCopied(false), 1500)
  }
  const leave = () => {
    setMenu(false)
    if (wallet.kind === 'evm') disconnect()
    else embedded.deactivate()
  }

  if (wrongChain) {
    return (
      <button className="btn-primary btn-sm" disabled={isPending} onClick={() => switchChain({ chainId: CHAIN_ID })}>
        Chuyển sang {CHAIN_NAME}
      </button>
    )
  }

  return (
    <div ref={root} className="relative">
      <button className="pill flex min-h-11 items-center gap-2 py-1 pl-3 pr-2 transition-colors hover:bg-white/10" onClick={() => setMenu((v) => !v)} aria-expanded={menu} aria-haspopup="menu">
        <TokenUSDC variant="branded" size={18} />
        <span className="text-sm font-semibold tabular-nums">{balance === undefined ? '...' : formatUsdc(balance, 2)}</span>
        <span className="mono hidden rounded-full bg-well px-2.5 py-1.5 text-xs tabular-nums sm:inline">{shortAddress(wallet.address)}</span>
        <ChevronDown className={`size-4 text-subtle transition-transform ${menu ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>
        {menu && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="card absolute right-0 top-full z-40 mt-2 w-72 space-y-1 !bg-[#16121f] p-2"
          >
            <div className="px-3 pb-1 pt-2">
              <p className="label">{wallet.kind === 'embedded' ? 'Ví Google (passkey)' : 'Ví EVM'} · {CHAIN_NAME}</p>
              <p className="mono mt-1.5 break-all text-xs leading-relaxed">{wallet.address}</p>
            </div>
            <button role="menuitem" className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-sm font-medium hover:bg-white/5" onClick={() => void copy()}>
              {copied ? <Check className="size-4 text-success" /> : <Copy className="size-4" />} Sao chép địa chỉ
            </button>
            <a role="menuitem" className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-sm font-medium hover:bg-white/5" href={explorerAddress(wallet.address)} target="_blank" rel="noreferrer">
              <ExternalLink className="size-4" /> Xem trên explorer
            </a>
            <button role="menuitem" className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-danger hover:bg-white/5" onClick={leave}>
              <LogOut className="size-4" /> Ngắt kết nối
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
