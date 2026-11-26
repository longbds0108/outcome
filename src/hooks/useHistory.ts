import { useQuery } from '@tanstack/react-query'
import { usePublicClient } from 'wagmi'
import { parseAbiItem, type Address, type Hex } from 'viem'
import { CHAIN_ID, USDC_ADDRESS } from '@/config/network'

const transferEvent = parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 value)')

export interface UsdcTransfer {
  hash: Hex
  block: bigint
  logIndex: number
  direction: 'in' | 'out' | 'self'
  counterparty: Address
  value: bigint
}

/** Windows tried newest-first. The RPC's own limits are unknown, so fall back to a smaller window on error. */
const WINDOWS = [20_000n, 5_000n, 1_000n]

/** Recent USDC transfers into or out of an address. Not full history. */
export function useUsdcHistory(address: Address | undefined) {
  const client = usePublicClient({ chainId: CHAIN_ID })
  return useQuery({
    queryKey: ['usdc-history', address],
    enabled: Boolean(address && client),
    refetchInterval: 20_000,
    retry: false,
    queryFn: async (): Promise<{ items: UsdcTransfer[]; window: bigint }> => {
      const head = await client!.getBlockNumber()
      let lastError: unknown
      for (const window of WINDOWS) {
        const fromBlock = head > window ? head - window : 0n
        try {
          const [sent, received] = await Promise.all([
            client!.getLogs({ address: USDC_ADDRESS, event: transferEvent, args: { from: address }, fromBlock, toBlock: head }),
            client!.getLogs({ address: USDC_ADDRESS, event: transferEvent, args: { to: address }, fromBlock, toBlock: head }),
          ])
          const seen = new Set<string>()
          const items: UsdcTransfer[] = []
          for (const log of [...sent, ...received]) {
            const key = `${log.transactionHash}-${log.logIndex}`
            if (seen.has(key)) continue
            seen.add(key)
            const from = log.args.from as Address
            const to = log.args.to as Address
            const out = from.toLowerCase() === address!.toLowerCase()
            const inn = to.toLowerCase() === address!.toLowerCase()
            items.push({
              hash: log.transactionHash,
              block: log.blockNumber,
              logIndex: log.logIndex,
              direction: out && inn ? 'self' : out ? 'out' : 'in',
              counterparty: out ? to : from,
              value: log.args.value as bigint,
            })
          }
          items.sort((a, b) => (a.block === b.block ? b.logIndex - a.logIndex : a.block < b.block ? 1 : -1))
          return { items, window }
        } catch (e) {
          lastError = e
        }
      }
      throw lastError
    },
  })
}
