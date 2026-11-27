import { useCallback, useEffect, useRef, useState } from 'react'
import { usePublicClient } from 'wagmi'
import type { Address, Hex } from 'viem'
import { useQueryClient } from '@tanstack/react-query'
import { CHAIN_ID } from '@/config/network'
import { isUserRejection, parseOnchainError } from '@/lib/errors'
import { useActiveWallet } from '@/wallet/ActiveWallet'
import type { Call } from '@/wallet/types'

export type TxPhase = 'idle' | 'signing' | 'confirming' | 'success' | 'error' | 'rejected' | 'unknown'

export interface TxState {
  phase: TxPhase
  /** Which step of a multi-step flow is waiting on the wallet (EVM wallets). */
  step?: { index: number; total: number }
  hash?: Hex
  error?: string
}

/**
 * Runs a list of calls with the active wallet and reports honest phases.
 * State resets whenever the wallet address changes, so a stale preview can
 * never be confirmed from a different wallet.
 */
export function useTx() {
  const wallet = useActiveWallet()
  const client = usePublicClient({ chainId: CHAIN_ID })
  const qc = useQueryClient()
  const [state, setState] = useState<TxState>({ phase: 'idle' })
  const runId = useRef(0)

  useEffect(() => {
    runId.current += 1
    setState({ phase: 'idle' })
  }, [wallet.address, wallet.kind])

  const run = useCallback(
    async (calls: Call[]) => {
      const id = ++runId.current
      const live = () => id === runId.current
      setState({ phase: 'signing' })
      let submitted: Hex | undefined
      try {
        const hash = await wallet.exec(calls, {
          onSigning: (index, total) => live() && setState({ phase: 'signing', step: { index, total } }),
          onSubmitted: (h) => {
            submitted = h
            if (live()) setState((s) => ({ ...s, phase: 'confirming', hash: h }))
          },
        })
        if (live()) setState({ phase: 'success', hash })
        await qc.invalidateQueries()
        return hash
      } catch (e) {
        if (!live()) return undefined
        if (isUserRejection(e)) {
          setState({ phase: 'rejected' })
        } else if (submitted) {
          // A hash exists but the result is unknown: look it up before allowing a retry.
          setState({ phase: 'unknown', hash: submitted, error: parseOnchainError(e) })
        } else {
          setState({ phase: 'error', error: parseOnchainError(e) })
        }
        return undefined
      }
    },
    [qc, wallet],
  )

  /** Re-check a transaction whose outcome was unclear. */
  const recheck = useCallback(async () => {
    const hash = state.hash
    if (!hash || !client) return
    try {
      const receipt = await client.getTransactionReceipt({ hash })
      if (receipt.status === 'success') {
        setState({ phase: 'success', hash })
        await qc.invalidateQueries()
      } else {
        setState({ phase: 'error', hash, error: 'The contract rejected this transaction.' })
      }
    } catch {
      setState((s) => ({ ...s, phase: 'unknown', error: 'The transaction is not on chain yet. Wait a little and check again.' }))
    }
  }, [client, qc, state.hash])

  const reset = useCallback(() => setState({ phase: 'idle' }), [])

  return { state, run, recheck, reset }
}

export type { Address }
