import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { Address } from 'viem'

export type DraftSide = 1 | 2

/** An order in progress. It lives above the routes so it survives the connect box, the mobile sheet and navigation. */
export interface Draft {
  market?: Address
  side: DraftSide | null
  amount: string
  step: 'edit' | 'review'
  /** Set when a guest pressed "Connect to review order": the panel opens on Review once a wallet connects. */
  resumeReview: boolean
}

const EMPTY: Draft = { side: null, amount: '', step: 'edit', resumeReview: false }

interface DraftCtx {
  draft: Draft
  /** The draft for one market; a draft that belongs to another market reads as empty. */
  draftFor: (market: Address) => Draft
  update: (market: Address, patch: Partial<Omit<Draft, 'market'>>) => void
  clear: () => void
}

const Ctx = createContext<DraftCtx | null>(null)

const same = (a?: string, b?: string) => Boolean(a && b && a.toLowerCase() === b.toLowerCase())

export function OrderDraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const draftFor = useCallback((market: Address) => (same(draft.market, market) ? draft : { ...EMPTY, market }), [draft])
  const update = useCallback(
    (market: Address, patch: Partial<Omit<Draft, 'market'>>) =>
      setDraft((d) => ({ ...(same(d.market, market) ? d : EMPTY), ...patch, market })),
    [],
  )
  const clear = useCallback(() => setDraft(EMPTY), [])
  const value = useMemo(() => ({ draft, draftFor, update, clear }), [draft, draftFor, update, clear])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useOrderDraft(): DraftCtx {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useOrderDraft must be used inside OrderDraftProvider')
  return ctx
}
