import type { Address, Hex } from 'viem'

export interface Call {
  to: Address
  data: Hex
  value?: bigint
}

export interface ExecCallbacks {
  /** A signature or passkey prompt is open for step `index` of `total`. */
  onSigning?: (index: number, total: number) => void
  /** A transaction or user operation hash exists; confirmation is pending. */
  onSubmitted?: (hash: Hex) => void
}

export type WalletKind = 'evm' | 'embedded'

export interface ActiveWallet {
  kind: WalletKind | null
  address?: Address
  /** Run calls in order. EVM wallets sign one by one; embedded wallets batch them in one user operation. */
  exec: (calls: Call[], cb?: ExecCallbacks) => Promise<Hex>
  /** True when the wallet signs the whole batch in a single confirmation. */
  batches: boolean
}
