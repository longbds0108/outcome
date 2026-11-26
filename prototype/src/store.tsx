import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { DEMO_ADDRESS, type CategoryId, MARKETS, NETWORK_FEE, SEED_HISTORY, type Market, type Tx } from './data'

export type Page = 'home' | 'markets' | 'detail' | 'wallet' | 'system'
export type Side = 'yes' | 'no'
export type OrderStep = 'edit' | 'review' | 'signing' | 'confirming' | 'success' | 'failed' | 'rejected'
export type Sim = 'success' | 'rejected' | 'failed'
export type Account = { kind: 'evm' | 'google'; address: string } | null

export interface Draft {
  marketId: string
  side: Side | null
  amount: string
}
export interface Toast { id: number; text: string; tone: 'ok' | 'err' | 'info' }

interface Store {
  page: Page
  marketId: string
  quickId: string | null
  cat: CategoryId | 'all'
  setCat: (c: CategoryId | 'all') => void
  account: Account
  balance: number
  history: Tx[]
  draft: Draft
  orderStep: OrderStep
  sim: Sim
  connectOpen: boolean
  toasts: Toast[]
  positions: Record<string, { yes: number; no: number }>
  markets: Market[]
  go: (page: Page, marketId?: string) => void
  quick: (id: string | null) => void
  setDraft: (patch: Partial<Draft>) => void
  setOrderStep: (s: OrderStep) => void
  openConnect: (afterConnect?: 'review') => void
  closeConnect: () => void
  connect: (kind: 'evm' | 'google') => void
  disconnect: () => void
  setSim: (s: Sim) => void
  submitOrder: () => void
  credit: (amount: number, label: string, kind: Tx['kind']) => void
  debit: (amount: number, label: string, kind: Tx['kind']) => void
  toast: (text: string, tone?: Toast['tone']) => void
}

const Ctx = createContext<Store | null>(null)
export const useStore = () => {
  const v = useContext(Ctx)
  if (!v) throw new Error('StoreProvider missing')
  return v
}

/** One shared 1s clock for countdowns. */
const listeners = new Set<() => void>()
let tickId: ReturnType<typeof setInterval> | undefined
export function useNow() {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const fn = () => setNow(Date.now())
    listeners.add(fn)
    if (!tickId) tickId = setInterval(() => listeners.forEach((l) => l()), 1000)
    return () => {
      listeners.delete(fn)
      if (listeners.size === 0 && tickId) {
        clearInterval(tickId)
        tickId = undefined
      }
    }
  }, [])
  return now
}

export function StoreProvider({ children, initialPage = 'home' }: { children: ReactNode; initialPage?: Page }) {
  const [page, setPage] = useState<Page>(initialPage)
  const [marketId, setMarketId] = useState('cpi-nov')
  const [quickId, setQuickId] = useState<string | null>(null)
  const [cat, setCat] = useState<CategoryId | 'all'>('all')
  const [account, setAccount] = useState<Account>(null)
  const [balance, setBalance] = useState(248.5)
  const [history, setHistory] = useState<Tx[]>(SEED_HISTORY)
  const [draft, setDraftState] = useState<Draft>({ marketId: 'cpi-nov', side: null, amount: '' })
  const [orderStep, setOrderStep] = useState<OrderStep>('edit')
  const [sim, setSim] = useState<Sim>('success')
  const [connectOpen, setConnectOpen] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [positions, setPositions] = useState<Store['positions']>({})
  const [bumps, setBumps] = useState<Record<string, { yes: number; no: number }>>({})
  const afterConnect = useRef<'review' | null>(null)
  const toastId = useRef(0)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])

  const markets = useMemo(() => MARKETS.map((m) => (bumps[m.id] ? { ...m, yes: m.yes + bumps[m.id].yes, no: m.no + bumps[m.id].no } : m)), [bumps])

  const toast = useCallback((text: string, tone: Toast['tone'] = 'info') => {
    const id = ++toastId.current
    setToasts((t) => [...t.slice(-2), { id, text, tone }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600)
  }, [])

  const go = useCallback((p: Page, id?: string) => {
    setQuickId(null)
    setPage(p)
    if (id) {
      setMarketId(id)
      // The draft belongs to one market. Opening a different market starts a fresh draft.
      setDraftState((d) => (d.marketId === id ? d : { marketId: id, side: null, amount: '' }))
      setOrderStep((s) => (s === 'edit' || s === 'review' ? 'edit' : s))
    }
    document.querySelector('.oc-scroll')?.scrollTo({ top: 0 })
  }, [])

  const setDraft = useCallback((patch: Partial<Draft>) => setDraftState((d) => ({ ...d, ...patch })), [])

  const connect = useCallback((kind: 'evm' | 'google') => {
    setAccount({ kind, address: DEMO_ADDRESS })
    setConnectOpen(false)
    toast(kind === 'evm' ? 'EVM wallet connected (demo)' : 'Signed in with Google (demo)', 'ok')
    if (afterConnect.current === 'review') {
      afterConnect.current = null
      setOrderStep('review')
    }
  }, [toast])

  const openConnect = useCallback((after?: 'review') => {
    afterConnect.current = after ?? null
    setConnectOpen(true)
  }, [])

  const credit = useCallback((amount: number, label: string, kind: Tx['kind']) => {
    setBalance((b) => b + amount)
    setHistory((h) => [{ id: `t${Date.now()}`, kind, label, amount, at: 0, status: 'confirmed' }, ...h])
  }, [])
  const debit = useCallback((amount: number, label: string, kind: Tx['kind']) => {
    setBalance((b) => b - amount)
    setHistory((h) => [{ id: `t${Date.now()}`, kind, label, amount: -amount, at: 0, status: 'confirmed' }, ...h])
  }, [])

  const submitOrder = useCallback(() => {
    const amount = Number(draft.amount)
    const side = draft.side
    if (!side || !amount) return
    timers.current.forEach(clearTimeout)
    setOrderStep('signing')
    timers.current = [
      setTimeout(() => {
        if (sim === 'rejected') return setOrderStep('rejected')
        setOrderStep('confirming')
        timers.current.push(
          setTimeout(() => {
            if (sim === 'failed') return setOrderStep('failed')
            setBumps((b) => ({ ...b, [draft.marketId]: { yes: (b[draft.marketId]?.yes ?? 0) + (side === 'yes' ? amount : 0), no: (b[draft.marketId]?.no ?? 0) + (side === 'no' ? amount : 0) } }))
            setPositions((p) => ({ ...p, [draft.marketId]: { yes: (p[draft.marketId]?.yes ?? 0) + (side === 'yes' ? amount : 0), no: (p[draft.marketId]?.no ?? 0) + (side === 'no' ? amount : 0) } }))
            const title = MARKETS.find((m) => m.id === draft.marketId)?.question ?? 'market'
            debit(amount + NETWORK_FEE, `${side.toUpperCase()} on ${title.slice(0, 34)}…`, 'order')
            setOrderStep('success')
          }, 1900),
        )
      }, 1500),
    ]
  }, [draft, sim, debit])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const value: Store = {
    page, marketId, quickId, cat, setCat, account, balance, history, draft, orderStep, sim, connectOpen, toasts, positions, markets,
    go, quick: setQuickId, setDraft, setOrderStep, openConnect, closeConnect: () => setConnectOpen(false), connect,
    disconnect: () => setAccount(null), setSim, submitOrder, credit, debit, toast,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
