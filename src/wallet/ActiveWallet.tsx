import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react'
import { useAccount, usePublicClient, useSwitchChain, useWalletClient } from 'wagmi'
import type { Hex } from 'viem'
import { CHAIN_ID } from '@/config/network'
import { useEmbeddedWallet } from '@/wallet/EmbeddedWallet'
import type { ActiveWallet, Call, ExecCallbacks } from '@/wallet/types'

const Ctx = createContext<ActiveWallet | null>(null)

/**
 * One active wallet at a time: an EVM wallet (RainbowKit) or the embedded
 * Circle passkey wallet. Whichever connects last takes over.
 */
export function ActiveWalletProvider({ children }: { children: ReactNode }) {
  const evm = useAccount()
  const { data: walletClient } = useWalletClient()
  const publicClient = usePublicClient({ chainId: CHAIN_ID })
  const { switchChainAsync } = useSwitchChain()
  const embedded = useEmbeddedWallet()
  const deactivateEmbedded = embedded.deactivate

  const evmConnected = evm.isConnected && Boolean(evm.address)
  const embeddedReady = Boolean(embedded.account)

  // An EVM wallet connecting takes over from the embedded wallet. The embedded sign-in flow disconnects EVM first.
  useEffect(() => {
    if (evmConnected && embeddedReady) deactivateEmbedded()
  }, [evmConnected, embeddedReady, deactivateEmbedded])

  const evmExec = useCallback(
    async (calls: Call[], cb?: ExecCallbacks): Promise<Hex> => {
      if (!walletClient || !evm.address || !publicClient) throw new Error('Wallet not connected')
      if (evm.chainId !== CHAIN_ID) await switchChainAsync({ chainId: CHAIN_ID })
      let last: Hex = '0x'
      for (let i = 0; i < calls.length; i++) {
        cb?.onSigning?.(i, calls.length)
        const call = calls[i]
        last = await walletClient.sendTransaction({
          account: evm.address,
          chain: walletClient.chain,
          to: call.to,
          data: call.data,
          value: call.value,
        })
        cb?.onSubmitted?.(last)
        const receipt = await publicClient.waitForTransactionReceipt({ hash: last })
        if (receipt.status !== 'success') throw new Error('reverted')
      }
      return last
    },
    [evm.address, evm.chainId, publicClient, switchChainAsync, walletClient],
  )

  const value = useMemo<ActiveWallet>(() => {
    if (evmConnected && evm.address) return { kind: 'evm', address: evm.address, exec: evmExec, batches: false }
    if (embedded.account) return { kind: 'embedded', address: embedded.account.address, exec: embedded.send, batches: true }
    return {
      kind: null,
      exec: () => Promise.reject(new Error('No wallet connected')),
      batches: false,
    }
  }, [embedded.account, embedded.send, evm.address, evmConnected, evmExec])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

/** True when an EVM wallet is connected on a chain other than Arc. */
export function useWrongChain(): boolean {
  const wallet = useActiveWallet()
  const { chainId } = useAccount()
  return wallet.kind === 'evm' && chainId !== CHAIN_ID
}

export function useActiveWallet(): ActiveWallet {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useActiveWallet must be used inside ActiveWalletProvider')
  return ctx
}
