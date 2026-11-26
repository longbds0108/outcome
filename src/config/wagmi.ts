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

// WalletConnect-based wallets only appear when a real project ID is configured.
const wallets = WALLETCONNECT_PROJECT_ID
  ? [injectedWallet, metaMaskWallet, coinbaseWallet, rainbowWallet, walletConnectWallet]
  : [injectedWallet, metaMaskWallet, coinbaseWallet]

const connectors = connectorsForWallets([{ groupName: 'Ví EVM', wallets }], {
  appName,
  projectId: WALLETCONNECT_PROJECT_ID ?? '',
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
