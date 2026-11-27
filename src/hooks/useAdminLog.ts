import { useQuery } from '@tanstack/react-query'
import { usePublicClient } from 'wagmi'
import { parseAbiItem, type Address, type Hex } from 'viem'
import { CHAIN_ID, FACTORY_ADDRESS, FACTORY_DEPLOY_BLOCK } from '@/config/network'

const created = parseAbiItem('event MarketCreated(uint256 indexed id, address indexed market, address indexed creator, string question, uint64 closeTime, uint64 resolveDeadline)')
const proposed = parseAbiItem('event OutcomeProposed(address indexed resolver, uint8 indexed outcome, string evidenceURI)')
const finalized = parseAbiItem('event MarketFinalized(address indexed finalizer, uint8 indexed outcome)')
const cancelled = parseAbiItem('event MarketCancelled(address indexed admin, string reason)')

const CHUNK = 10_000n
const MAX_CHUNKS = 30
/** Used only when the deployment block is not configured: recent activity, not history. */
const FALLBACK_LOOKBACK = 5_000n

export interface AdminEvent {
  kind: 'created' | 'proposed' | 'finalized' | 'cancelled'
  actor: Address
  market: Address
  detail: string
  hash: Hex
  block: bigint
  logIndex: number
  timestamp?: number
}

export function useAdminLog(markets: Address[] | undefined) {
  const client = usePublicClient({ chainId: CHAIN_ID })
  return useQuery({
    queryKey: ['admin-log', markets?.join(',')],
    enabled: Boolean(client && FACTORY_ADDRESS && markets),
    refetchInterval: 30_000,
    retry: false,
    queryFn: async () => {
      const head = await client!.getBlockNumber()
      const start = FACTORY_DEPLOY_BLOCK ?? (head > FALLBACK_LOOKBACK ? head - FALLBACK_LOOKBACK : 0n)
      const events: AdminEvent[] = []
      let to = head
      let chunks = 0
      let scannedFrom = head
      while (to >= start && chunks < MAX_CHUNKS) {
        const from = to - CHUNK + 1n > start ? to - CHUNK + 1n : start
        const [factoryLogs, marketLogs] = await Promise.all([
          client!.getLogs({ address: FACTORY_ADDRESS, event: created, fromBlock: from, toBlock: to }),
          markets && markets.length > 0
            ? client!.getLogs({ address: markets, events: [proposed, finalized, cancelled], fromBlock: from, toBlock: to })
            : Promise.resolve([]),
        ])
        for (const l of factoryLogs) {
          events.push({ kind: 'created', actor: l.args.creator as Address, market: l.args.market as Address, detail: l.args.question as string, hash: l.transactionHash, block: l.blockNumber, logIndex: l.logIndex })
        }
        for (const l of marketLogs) {
          if (l.eventName === 'OutcomeProposed') events.push({ kind: 'proposed', actor: l.args.resolver as Address, market: l.address, detail: `${l.args.outcome === 1 ? 'YES' : 'NO'} · ${l.args.evidenceURI}`, hash: l.transactionHash, block: l.blockNumber, logIndex: l.logIndex })
          else if (l.eventName === 'MarketFinalized') events.push({ kind: 'finalized', actor: l.args.finalizer as Address, market: l.address, detail: l.args.outcome === 1 ? 'YES' : 'NO', hash: l.transactionHash, block: l.blockNumber, logIndex: l.logIndex })
          else if (l.eventName === 'MarketCancelled') events.push({ kind: 'cancelled', actor: l.args.admin as Address, market: l.address, detail: l.args.reason as string, hash: l.transactionHash, block: l.blockNumber, logIndex: l.logIndex })
        }
        scannedFrom = from
        chunks += 1
        if (from === start) break
        to = from - 1n
      }
      events.sort((a, b) => (a.block === b.block ? b.logIndex - a.logIndex : a.block < b.block ? 1 : -1))

      // Timestamps for the newest events only.
      const blocks = [...new Set(events.slice(0, 40).map((e) => e.block))]
      const stamps = new Map<bigint, number>()
      await Promise.all(
        blocks.map(async (b) => {
          const block = await client!.getBlock({ blockNumber: b })
          stamps.set(b, Number(block.timestamp))
        }),
      )
      for (const e of events) e.timestamp = stamps.get(e.block)
      return { events, complete: scannedFrom <= start, scannedFrom, head }
    },
  })
}
