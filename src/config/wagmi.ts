import { createConfig, http } from 'wagmi'
import { connectorsForWallets } from '@rainbow-me/rainbowkit'
import {
  coinbaseWallet,
  injectedWallet,
  metaMaskWallet,
  rainbowWallet,
  walletConnectWallet,
} from '@rainbow-me/rainbowkit/wallets'
import { ARC_RPC_URL, WALLETCONNECT_PROJECT_ID, arcChain } from '@/config/network'

const appName = 'Outcome'

// MetaMask falls back to WalletConnect when its extension is missing, so without a
// project ID it is only listed when injected.
const hasMetaMask =
  typeof window !== 'undefined' && Boolean((window as { ethereum?: { isMetaMask?: boolean } }).ethereum?.isMetaMask)

// WalletConnect-based wallets only appear when a real project ID is configured.
const wallets = WALLETCONNECT_PROJECT_ID
  ? [injectedWallet, metaMaskWallet, coinbaseWallet, rainbowWallet, walletConnectWallet]
  : [injectedWallet, ...(hasMetaMask ? [metaMaskWallet] : []), coinbaseWallet]

// RainbowKit throws on an empty projectId even when no listed wallet uses WalletConnect.
const connectors = connectorsForWallets([{ groupName: 'EVM wallets', wallets }], {
  appName,
  projectId: WALLETCONNECT_PROJECT_ID ?? 'walletconnect-not-configured',
})

export const wagmiConfig = createConfig({
  chains: [arcChain],
  connectors,
  transports: { [arcChain.id]: http(ARC_RPC_URL) },
})

declare module 'wagmi' {
  interface Register {
    config: typeof wagmiConfig
  }
}
