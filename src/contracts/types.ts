import type { Address, Hex } from 'viem'

export const Side = { None: 0, Yes: 1, No: 2 } as const
export type SideValue = (typeof Side)[keyof typeof Side]

export const Status = {
  Open: 0,
  Closed: 1,
  Proposed: 2,
  Finalized: 3,
  Cancelled: 4,
  Expired: 5,
} as const
export type StatusValue = (typeof Status)[keyof typeof Status]

export const sideLabel = (s: number) => (s === Side.Yes ? 'YES' : s === Side.No ? 'NO' : '—')

export interface Market {
  address: Address
  admin: Address
  resolver: Address
  finalizer: Address
  question: string
  rules: string
  source: string
  rulesHash: Hex
  closeTime: number
  resolveDeadline: number
  challengeWindow: number
  minStake: bigint
  status: number
  totalYes: bigint
  totalNo: bigint
  proposedOutcome: number
  proposedAt: number
  evidenceURI: string
  winningSide: number
  cancelReason: string
  isRefund: boolean
}

export interface Position {
  yesStake: bigint
  noStake: bigint
  claimed: boolean
  claimable: bigint
  refund: boolean
}

export const poolOf = (m: Pick<Market, 'totalYes' | 'totalNo'>) => m.totalYes + m.totalNo

/** The three buckets the UI shows: taking orders, waiting on a result, or settled (resolved, cancelled or expired). */
export type Phase = 'open' | 'wait' | 'resolved'

/** Chain status can lag the clock between refreshes, so an Open market past its close time already counts as waiting. */
export function phaseOf(m: Pick<Market, 'status' | 'closeTime'>, now: number): Phase {
  if (m.status === Status.Open) return now < m.closeTime ? 'open' : 'wait'
  if (m.status === Status.Closed || m.status === Status.Proposed) return 'wait'
  return 'resolved'
}

/** Settled result: a winning side, or void when every stake is refundable. */
export type Result = 'yes' | 'no' | 'void'

export function resultOf(m: Pick<Market, 'status' | 'winningSide' | 'isRefund'>): Result | undefined {
  if (m.status === Status.Cancelled || m.status === Status.Expired) return 'void'
  if (m.status !== Status.Finalized) return undefined
  if (m.isRefund) return 'void'
  return m.winningSide === Side.Yes ? 'yes' : 'no'
}
