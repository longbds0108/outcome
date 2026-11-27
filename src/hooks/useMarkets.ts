import { useQuery } from '@tanstack/react-query'
import { usePublicClient } from 'wagmi'
import { zeroAddress, type Address } from 'viem'
import { factoryAbi, marketAbi } from '@/contracts/abi'
import type { Market, Position } from '@/contracts/types'
import { CHAIN_ID, FACTORY_ADDRESS } from '@/config/network'

const REFRESH_MS = 15_000

function useClient() {
  const client = usePublicClient({ chainId: CHAIN_ID })
  if (!client) throw new Error('Public client unavailable')
  return client
}

export function useMarketReader() {
  const client = useClient()
  return async (address: Address): Promise<Market> => {
    const info = await client.readContract({ address, abi: marketAbi, functionName: 'getInfo' })
    return {
      address,
      admin: info.admin,
      resolver: info.resolver,
      finalizer: info.finalizer,
      question: info.question,
      rules: info.rules,
      source: info.source,
      rulesHash: info.rulesHash,
      closeTime: Number(info.closeTime),
      resolveDeadline: Number(info.resolveDeadline),
      challengeWindow: Number(info.challengeWindow),
      minStake: info.minStake,
      status: info.status,
      totalYes: info.totalYes,
      totalNo: info.totalNo,
      proposedOutcome: info.proposedOutcome,
      proposedAt: Number(info.proposedAt),
      evidenceURI: info.evidenceURI,
      winningSide: info.winningSide,
      cancelReason: info.cancelReason,
      isRefund: info.isRefund,
    }
  }
}

/** All markets, newest first. The contract is the only source of truth. */
export function useMarkets() {
  const client = useClient()
  const read = useMarketReader()
  return useQuery({
    queryKey: ['markets', FACTORY_ADDRESS],
    enabled: Boolean(FACTORY_ADDRESS),
    refetchInterval: REFRESH_MS,
    queryFn: async (): Promise<Market[]> => {
      if (!FACTORY_ADDRESS) return []
      const count = await client.readContract({ address: FACTORY_ADDRESS, abi: factoryAbi, functionName: 'marketCount' })
      if (count === 0n) return []
      const addresses = await client.readContract({
        address: FACTORY_ADDRESS,
        abi: factoryAbi,
        functionName: 'getMarkets',
        args: [0n, count],
      })
      const markets = await Promise.all(addresses.map((a) => read(a)))
      return markets.reverse()
    },
  })
}

export function useMarket(address: Address | undefined) {
  const read = useMarketReader()
  return useQuery({
    queryKey: ['market', address],
    enabled: Boolean(address),
    refetchInterval: REFRESH_MS,
    queryFn: () => read(address as Address),
  })
}

export function usePosition(market: Address | undefined, user: Address | undefined) {
  const client = useClient()
  return useQuery({
    queryKey: ['position', market, user],
    enabled: Boolean(market && user),
    refetchInterval: REFRESH_MS,
    queryFn: async (): Promise<Position> => {
      const [yesStake, noStake, claimed, claimable, refund] = await client.readContract({
        address: market as Address,
        abi: marketAbi,
        functionName: 'positionOf',
        args: [user as Address],
      })
      return { yesStake, noStake, claimed, claimable, refund }
    },
  })
}

export function usePositions(markets: Market[] | undefined, user: Address | undefined) {
  const client = useClient()
  return useQuery({
    queryKey: ['positions', user, markets?.map((m) => m.address).join(',')],
    enabled: Boolean(user && markets && markets.length > 0),
    refetchInterval: REFRESH_MS,
    queryFn: async (): Promise<Record<string, Position>> => {
      const entries = await Promise.all(
        (markets ?? []).map(async (m) => {
          const [yesStake, noStake, claimed, claimable, refund] = await client.readContract({
            address: m.address,
            abi: marketAbi,
            functionName: 'positionOf',
            args: [user as Address],
          })
          return [m.address, { yesStake, noStake, claimed, claimable, refund }] as const
        }),
      )
      return Object.fromEntries(entries)
    },
  })
}

/**
 * Estimated payout if `side` wins after adding `amount`, from the contract's quotePayout
 * (stake on that side, including any earlier stake, times pool over side total). Never derived from the card percentages.
 */
export function useQuote(market: Address, user: Address | undefined, side: number | null, amount: bigint | undefined, pool: string) {
  const client = useClient()
  return useQuery({
    queryKey: ['quote', market, user, side, amount?.toString(), pool],
    enabled: Boolean(side && amount !== undefined),
    queryFn: () =>
      client.readContract({ address: market, abi: marketAbi, functionName: 'quotePayout', args: [user ?? zeroAddress, side as number, amount as bigint] }),
  })
}

/** Estimated chain time (seconds), anchored to the latest block timestamp. */
export function useChainNow(): number {
  const client = useClient()
  const { data } = useQuery({
    queryKey: ['chain-time'],
    refetchInterval: REFRESH_MS,
    queryFn: async () => {
      const block = await client.getBlock()
      return { chain: Number(block.timestamp), local: Date.now() }
    },
  })
  if (!data) return Math.floor(Date.now() / 1000)
  return data.chain + Math.floor((Date.now() - data.local) / 1000)
}
