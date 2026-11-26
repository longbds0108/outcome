import { defineChain, type Address } from 'viem'
import { arcTestnet } from 'viem/chains'

/**
 * Network configuration. The app targets Arc Testnet only.
 * Facts (chain ID, RPC, explorer, USDC predeploy) come from Arc's public docs.
 */
export const ARC_RPC_URL = 'https://rpc.testnet.arc.io'

export const arcChain = defineChain({
  ...arcTestnet,
  rpcUrls: { default: { http: [ARC_RPC_URL] } },
})

export const CHAIN_ID = arcChain.id
export const CHAIN_NAME = 'Arc Testnet'
export const EXPLORER_URL = 'https://explorer.testnet.arc.io'

/** USDC ERC-20 view (6 decimals). On Arc this is the same pool as the native gas balance. */
export const USDC_ADDRESS: Address = '0x3600000000000000000000000000000000000000'
export const USDC_DECIMALS = 6

export const explorerTx = (hash: string) => `${EXPLORER_URL}/tx/${hash}`
export const explorerAddress = (addr: string) => `${EXPLORER_URL}/address/${addr}`

const env = import.meta.env

const asAddress = (v: string | undefined): Address | undefined =>
  v && /^0x[0-9a-fA-F]{40}$/.test(v) ? (v as Address) : undefined

/** Deployed market factory (set VITE_FACTORY_ADDRESS in .env after deploying). */
export const FACTORY_ADDRESS = asAddress(env.VITE_FACTORY_ADDRESS)
export const FACTORY_DEPLOY_BLOCK = env.VITE_FACTORY_DEPLOY_BLOCK ? BigInt(env.VITE_FACTORY_DEPLOY_BLOCK) : undefined

export const WALLETCONNECT_PROJECT_ID: string | undefined = env.VITE_WALLETCONNECT_PROJECT_ID || undefined

export const CIRCLE_CLIENT_KEY: string | undefined = env.VITE_CLIENT_KEY || undefined
export const CIRCLE_CLIENT_URL: string = env.VITE_CLIENT_URL || 'https://modular-sdk.circle.com/v1/rpc/w3s/buidl'
/** Gas sponsorship stays off until a Gas Station policy is verified on Arc. */
export const USE_PAYMASTER = env.VITE_USE_PAYMASTER === 'true'
