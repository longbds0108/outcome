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

export const STATUS_LABEL: Record<number, string> = {
  [Status.Open]: 'Đang mở',
  [Status.Closed]: 'Chờ kết quả',
  [Status.Proposed]: 'Đã đề xuất',
  [Status.Finalized]: 'Đã chốt',
  [Status.Cancelled]: 'Đã hủy',
  [Status.Expired]: 'Hết hạn chưa chốt',
}

export const sideLabel = (s: number) => (s === Side.Yes ? 'Yes' : s === Side.No ? 'No' : '—')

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
