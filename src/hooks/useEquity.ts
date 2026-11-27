import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toEventSelector, type Address } from 'viem'
import { EXPLORER_URL, USDC_ADDRESS } from '@/config/network'
import { phaseOf, resultOf, Side, Status, type Market, type Position } from '@/contracts/types'

/**
 * Account value over time, rebuilt from the Arc explorer (Blockscout API, CORS-enabled):
 * - wallet balance: every native USDC balance change (includes network fees),
 * - in positions: USDC sent to a market counts at cost until the market settles, then at its
 *   payout (0 if the side lost, the stake on refund) until it is claimed back into the wallet.
 * Pools have no price between orders, so open positions are not marked to market.
 */

const API = `${EXPLORER_URL}/api/v2`
const MAX_PAGES = 20
const SIX_MONTHS = 183 * 86_400
const FINALIZED = toEventSelector('event MarketFinalized(address indexed finalizer, uint8 indexed outcome)')
const CANCELLED = toEventSelector('event MarketCancelled(address indexed admin, string reason)')

export interface EquityPoint {
  /** Unix seconds. */
  t: number
  /** Wallet balance plus value in positions, 6-decimal USDC. */
  total: bigint
  /** Wallet balance, 6-decimal USDC. */
  available: bigint
}

interface Page<T> {
  items: T[]
  next_page_params: Record<string, string | number> | null
}

const ts = (iso: string) => Math.floor(Date.parse(iso) / 1000)
const lower = (a: string) => a.toLowerCase()

async function pages<T>(path: string, stop: (items: T[]) => boolean): Promise<{ items: T[]; complete: boolean }> {
  const items: T[] = []
  let params: Record<string, string | number> | null = {}
  for (let i = 0; i < MAX_PAGES && params; i++) {
    const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))
    const sep = path.includes('?') ? '&' : '?'
    const res = await fetch(`${API}${path}${qs.size ? sep + qs.toString() : ''}`, { headers: { accept: 'application/json' } })
    if (!res.ok) throw new Error(`Explorer responded ${res.status}`)
    const page = (await res.json()) as Page<T>
    items.push(...page.items)
    params = page.next_page_params
    if (stop(page.items)) return { items, complete: !params }
  }
  return { items, complete: !params }
}

interface BalanceItem { block_timestamp: string; delta: string; value: string }
interface TransferItem { timestamp: string; from: { hash: string }; to: { hash: string }; total: { value: string }; type: string }
interface LogItem { topics: (string | null)[]; block_timestamp?: string }

interface Raw {
  balance: { t: number; value: bigint }[]
  /** Balance before the oldest known change. */
  opening: bigint
  /** Oldest time the history covers (undefined when there is no activity at all). */
  since?: number
  transfers: { t: number; from: string; to: string; value: bigint }[]
  settledAt: Record<string, number>
}

const NATIVE_TO_USDC = 10n ** 12n

async function load(address: Address, marketAddrs: string[]): Promise<Raw> {
  const horizon = Math.floor(Date.now() / 1000) - SIX_MONTHS
  const [bal, tx] = await Promise.all([
    pages<BalanceItem>(`/addresses/${address}/coin-balance-history`, (it) => it.length > 0 && ts(it[it.length - 1].block_timestamp) < horizon),
    pages<TransferItem>(`/addresses/${address}/token-transfers?type=ERC-20&token=${USDC_ADDRESS}`, (it) => it.length > 0 && ts(it[it.length - 1].timestamp) < horizon),
  ])
  const balance = bal.items
    .map((b) => ({ t: ts(b.block_timestamp), value: BigInt(b.value) / NATIVE_TO_USDC, delta: BigInt(b.delta) / NATIVE_TO_USDC }))
    .sort((a, b) => a.t - b.t)
  const oldest = balance[0]
  const opening = oldest ? (bal.complete ? 0n : oldest.value - oldest.delta) : 0n

  const transfers = tx.items
    .filter((x) => x.type === 'token_transfer')
    .map((x) => ({ t: ts(x.timestamp), from: lower(x.from.hash), to: lower(x.to.hash), value: BigInt(x.total.value) }))
    .sort((a, b) => a.t - b.t)

  // Settlement time for each market this wallet touched.
  const known = new Set(marketAddrs.map(lower))
  const touched = [...new Set(transfers.flatMap((x) => [x.from, x.to]).filter((a) => known.has(a)))]
  const settledAt: Record<string, number> = {}
  await Promise.all(
    touched.map(async (m) => {
      const logs = await pages<LogItem>(`/addresses/${m}/logs`, () => false)
      const hit = logs.items.filter((l) => l.topics[0] === FINALIZED || l.topics[0] === CANCELLED).map((l) => (l.block_timestamp ? ts(l.block_timestamp) : 0))
      if (hit.length) settledAt[m] = Math.min(...hit.filter(Boolean))
    }),
  )
  return { balance: balance.map(({ t, value }) => ({ t, value })), opening, since: bal.complete ? undefined : oldest?.t, transfers, settledAt }
}

/** What a settled position is worth: both stakes on refund, the pro-rata pool share if it won, 0 if it lost. */
function settledValue(m: Market, p: Position | undefined): bigint {
  if (!p) return 0n
  if (p.refund) return p.yesStake + p.noStake
  const winTotal = m.winningSide === Side.Yes ? m.totalYes : m.totalNo
  const mine = m.winningSide === Side.Yes ? p.yesStake : p.noStake
  return winTotal === 0n ? 0n : (mine * (m.totalYes + m.totalNo)) / winTotal
}

/** USDC currently in positions: stakes in open or awaiting markets, plus unclaimed payouts and refunds. */
export function positionsValue(markets: Market[] | undefined, positions: Record<string, Position> | undefined, now: number): bigint {
  let sum = 0n
  for (const m of markets ?? []) {
    const p = positions?.[m.address]
    if (!p) continue
    if (phaseOf(m, now) === 'resolved') sum += p.claimed ? 0n : p.claimable
    else sum += p.yesStake + p.noStake
  }
  return sum
}

export function useEquityHistory(address: Address | undefined, markets: Market[] | undefined, positions: Record<string, Position> | undefined) {
  const addrs = markets?.map((m) => m.address) ?? []
  const q = useQuery({
    queryKey: ['equity-history', address, addrs.join(',')],
    enabled: Boolean(address && markets),
    refetchInterval: 60_000,
    retry: 1,
    placeholderData: (prev) => prev,
    queryFn: () => load(address as Address, addrs),
  })

  const series = useMemo(() => {
    const raw = q.data
    if (!raw || !markets) return undefined
    const byAddr = new Map(markets.map((m) => [lower(m.address), m]))
    const now = Math.floor(Date.now() / 1000)

    // Per-market timeline: placements at cost, then the settled value, then 0 once claimed.
    const timelines = new Map<string, { placed: { t: number; v: bigint }[]; claimT?: number; settleT?: number; final: bigint }>()
    for (const x of raw.transfers) {
      const toMarket = byAddr.get(x.to)
      const fromMarket = byAddr.get(x.from)
      const key = toMarket ? x.to : fromMarket ? x.from : undefined
      if (!key) continue
      const m = byAddr.get(key)!
      if (!timelines.has(key)) {
        const settleT = raw.settledAt[key] ?? (m.status === Status.Expired || (resultOf(m) === 'void' && m.status !== Status.Cancelled) ? m.resolveDeadline : undefined)
        timelines.set(key, { placed: [], settleT, final: settledValue(m, positions?.[m.address]) })
      }
      const tl = timelines.get(key)!
      if (toMarket) tl.placed.push({ t: x.t, v: x.value })
      else if (tl.claimT === undefined) tl.claimT = x.t
    }

    const balanceAt = (t: number) => {
      let v = raw.opening
      for (const b of raw.balance) {
        if (b.t > t) break
        v = b.value
      }
      return v
    }
    const inPositionsAt = (t: number) => {
      let sum = 0n
      for (const tl of timelines.values()) {
        if (tl.claimT !== undefined && tl.claimT <= t) continue
        if (tl.settleT !== undefined && tl.settleT <= t) sum += tl.final
        else for (const p of tl.placed) if (p.t <= t) sum += p.v
      }
      return sum
    }

    const times = new Set<number>()
    raw.balance.forEach((b) => times.add(b.t))
    for (const tl of timelines.values()) {
      tl.placed.forEach((p) => times.add(p.t))
      if (tl.claimT) times.add(tl.claimT)
      if (tl.settleT && tl.settleT <= now) times.add(tl.settleT)
    }
    const points: EquityPoint[] = [...times]
      .filter((t) => t <= now)
      .sort((a, b) => a - b)
      .map((t) => {
        const available = balanceAt(t)
        return { t, available, total: available + inPositionsAt(t) }
      })
    return { points, since: raw.since, opening: raw.opening }
  }, [q.data, markets, positions])

  return { ...q, series }
}

/** Value of a step series at time t (the last change at or before t). */
export function valueAt(points: EquityPoint[], t: number, opening: EquityPoint): EquityPoint {
  let v = opening
  for (const p of points) {
    if (p.t > t) break
    v = p
  }
  return v
}
