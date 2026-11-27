import { useQuery } from '@tanstack/react-query'
import { usePublicClient } from 'wagmi'
import { parseAbiItem, type Address, type Hex } from 'viem'
import { CHAIN_ID, EXPLORER_URL, USDC_ADDRESS } from '@/config/network'

const transferEvent = parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 value)')

export interface UsdcTransfer {
  hash: Hex
  block: bigint
  logIndex: number
  direction: 'in' | 'out' | 'self'
  counterparty: Address
  value: bigint
  /** Unix seconds; present when the explorer supplied the history. */
  time?: number
}

interface ExplorerTransfer {
  transaction_hash: Hex
  block_number: number
  log_index: number
  timestamp: string
  from: { hash: Address }
  to: { hash: Address }
  total: { value: string }
  type: string
}

/** Latest 50 USDC transfers with timestamps from the Arc explorer (Blockscout API). */
async function fromExplorer(address: Address): Promise<UsdcTransfer[]> {
  const res = await fetch(`${EXPLORER_URL}/api/v2/addresses/${address}/token-transfers?type=ERC-20&token=${USDC_ADDRESS}`, { headers: { accept: 'application/json' } })
  if (!res.ok) throw new Error(`Explorer responded ${res.status}`)
  const page = (await res.json()) as { items: ExplorerTransfer[] }
  const me = address.toLowerCase()
  return page.items
    .filter((x) => x.type === 'token_transfer')
    .map((x) => {
      const out = x.from.hash.toLowerCase() === me
      const inn = x.to.hash.toLowerCase() === me
      return {
        hash: x.transaction_hash,
        block: BigInt(x.block_number),
        logIndex: x.log_index,
        direction: out && inn ? 'self' : out ? 'out' : 'in',
        counterparty: out ? x.to.hash : x.from.hash,
        value: BigInt(x.total.value),
        time: Math.floor(Date.parse(x.timestamp) / 1000),
      } as UsdcTransfer
    })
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
    queryFn: async (): Promise<{ items: UsdcTransfer[]; window: bigint; full?: boolean }> => {
      // The explorer has full history with times; the RPC scan is the fallback and only covers recent blocks.
      try {
        return { items: await fromExplorer(address!), window: 0n, full: true }
      } catch {
        /* fall through to the RPC scan */
      }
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
