import { useQuery } from '@tanstack/react-query'
import { usePublicClient } from 'wagmi'
import { parseAbiItem, type Address, type Hex } from 'viem'
import { CHAIN_ID, FACTORY_DEPLOY_BLOCK } from '@/config/network'

const claimedEvent = parseAbiItem('event Claimed(address indexed user, uint256 amount, bool refund)')

const CHUNK = 10_000n
const MAX_CHUNKS = 30
const FALLBACK_LOOKBACK = 20_000n

export interface ClaimRecord {
  amount: bigint
  refund: boolean
  hash: Hex
}

/**
 * The user's past claims, read from Claimed events so a settled position can show the USDC received
 * and its transaction after a reload. Scans back from the head in chunks to the factory deploy block.
 */
export function useClaims(markets: Address[] | undefined, user: Address | undefined) {
  const client = usePublicClient({ chainId: CHAIN_ID })
  return useQuery({
    queryKey: ['claims', user, markets?.join(',')],
    enabled: Boolean(client && user && markets && markets.length > 0),
    refetchInterval: 30_000,
    retry: false,
    queryFn: async (): Promise<Record<string, ClaimRecord>> => {
      const head = await client!.getBlockNumber()
      const start = FACTORY_DEPLOY_BLOCK ?? (head > FALLBACK_LOOKBACK ? head - FALLBACK_LOOKBACK : 0n)
      const out: Record<string, ClaimRecord> = {}
      let to = head
      for (let i = 0; i < MAX_CHUNKS && to >= start; i++) {
        const from = to - CHUNK + 1n > start ? to - CHUNK + 1n : start
        const logs = await client!.getLogs({ address: markets!, event: claimedEvent, args: { user }, fromBlock: from, toBlock: to })
        for (const l of logs) {
          const key = l.address.toLowerCase()
          if (!out[key]) out[key] = { amount: l.args.amount as bigint, refund: Boolean(l.args.refund), hash: l.transactionHash }
        }
        if (from === start) break
        to = from - 1n
      }
      return out
    },
  })
}
