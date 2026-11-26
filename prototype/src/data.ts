/** DEMO DATA ONLY. Every market, pool, address and transaction below is invented for the prototype. */
import type { IconName } from './icons'

export type CategoryId = 'macro' | 'crypto' | 'politics' | 'sports' | 'tech' | 'culture'
export type MarketStatus = 'open' | 'wait' | 'resolved'
export type Outcome = 'yes' | 'no' | 'void'

export const CATEGORIES: { id: CategoryId; label: string; icon: IconName }[] = [
  { id: 'macro', label: 'Macro', icon: 'macro' },
  { id: 'crypto', label: 'Crypto', icon: 'crypto' },
  { id: 'politics', label: 'Politics', icon: 'politics' },
  { id: 'sports', label: 'Sports', icon: 'sports' },
  { id: 'tech', label: 'Tech', icon: 'tech' },
  { id: 'culture', label: 'Culture', icon: 'culture' },
]

export interface Market {
  id: string
  category: CategoryId
  question: string
  status: MarketStatus
  /** Hours from the prototype's start time. Negative means already passed. */
  closesInH: number
  /** Expected announcement, hours from start. Undefined when no date is published. */
  announceInH?: number
  yes: number
  no: number
  minOrder: number
  rules: string[]
  source: { label: string; note: string }
  outcome?: Outcome
  resolvedNote?: string
  featured?: boolean
}

export const MARKETS: Market[] = [
  {
    id: 'cpi-nov', category: 'macro', featured: true, status: 'open', closesInH: 52,
    question: 'Will US headline CPI for November 2026 rise 0.3% or more month over month?',
    yes: 6420, no: 4180, minOrder: 1,
    rules: [
      'Resolves YES if the seasonally adjusted all-items CPI-U change for November 2026, as printed in the first official release, is 0.3% or higher.',
      'Exactly 0.3% counts as YES. Later revisions are ignored.',
      'Resolves VOID if the source does not publish a figure by the resolution deadline.',
    ],
    source: { label: 'Official statistics agency CPI release', note: 'Demo source. A real market links the exact release page.' },
  },
  {
    id: 'btc-eoy', category: 'crypto', status: 'open', closesInH: 96,
    question: 'Will BTC close above $120,000 on December 31, 2026?',
    yes: 3150, no: 5870, minOrder: 1,
    rules: ['Resolves YES if the daily close on the named reference index is above $120,000 at 00:00 UTC on January 1, 2027.', 'Resolves VOID if the index is unavailable for the full day.'],
    source: { label: 'Reference price index (daily close)', note: 'Demo source.' },
  },
  {
    id: 'transit-bill', category: 'politics', status: 'open', closesInH: 240,
    question: 'Will the Metro Transit Funding Bill pass its final vote by December 20?',
    yes: 1840, no: 1210, minOrder: 1,
    rules: ['Resolves YES if the final chamber vote passes on or before 23:59 UTC December 20, 2026.', 'A postponed vote resolves NO.'],
    source: { label: 'Legislature voting record', note: 'Demo source.' },
  },
  {
    id: 'winter-cup', category: 'sports', status: 'open', closesInH: 30,
    question: 'Will Team Aurora win the Winter Cup final?',
    yes: 2290, no: 2760, minOrder: 1,
    rules: ['Resolves on the official final result after any extra time and penalties.', 'A cancelled or abandoned final resolves VOID.'],
    source: { label: 'Official tournament result page', note: 'Demo source. Teams and event are fictional.' },
  },
  {
    id: 'orbit-v3', category: 'tech', status: 'open', closesInH: 180,
    question: 'Will Orbit Labs release its v3 model to the public before December 15?',
    yes: 960, no: 2310, minOrder: 1,
    rules: ['Resolves YES if a general-availability announcement is published by the company before December 15, 2026 00:00 UTC.', 'Waitlist-only previews do not count.'],
    source: { label: 'Company announcement page', note: 'Demo source. Company is fictional.' },
  },
  {
    id: 'box-office', category: 'culture', status: 'open', closesInH: 300,
    question: 'Will "Northern Lights" finish first at the box office on the weekend of December 5?',
    yes: 540, no: 410, minOrder: 1,
    rules: ['Resolves on the first published domestic weekend ranking.', 'Ties resolve by the published order.'],
    source: { label: 'Weekend box office ranking', note: 'Demo source. Film is fictional.' },
  },
  {
    id: 'eth-4k', category: 'crypto', status: 'open', closesInH: 20,
    question: 'Will ETH trade above $4,000 at any point before the weekly close?',
    yes: 0, no: 0, minOrder: 1,
    rules: ['Any print above $4,000 on the reference index counts.', 'Resolves NO otherwise.'],
    source: { label: 'Reference price index', note: 'Demo source. A market with an empty pool shows the empty state.' },
  },
  {
    id: 'cpi-oct', category: 'macro', status: 'wait', closesInH: -30, announceInH: 18,
    question: 'Will US headline CPI for October 2026 rise 0.3% or more month over month?',
    yes: 8120, no: 7460, minOrder: 1,
    rules: ['Same rules as the November market, applied to the October 2026 release.'],
    source: { label: 'Official statistics agency CPI release', note: 'Demo source.' },
  },
  {
    id: 'eth-nov', category: 'crypto', status: 'wait', closesInH: -6,
    question: 'Will ETH close above $3,800 on November 26, 2026?',
    yes: 1980, no: 2240, minOrder: 1,
    rules: ['Resolves on the 00:00 UTC daily close of the reference index.'],
    source: { label: 'Reference price index (daily close)', note: 'Demo source. No announcement time is published for this market.' },
  },
  {
    id: 'cup-semi', category: 'sports', status: 'resolved', closesInH: -120, outcome: 'yes',
    question: 'Will Team Aurora reach the Winter Cup final?',
    yes: 3410, no: 1650, minOrder: 1, rules: ['Resolved on the official semi-final result.'],
    source: { label: 'Official tournament result page', note: 'Demo source.' },
    resolvedNote: 'Aurora won the semi-final 2 to 1. Confirmed by a second reviewer after the review window.',
  },
  {
    id: 'rate-hold', category: 'macro', status: 'resolved', closesInH: -400, outcome: 'no',
    question: 'Will the central bank cut its policy rate at the November meeting?',
    yes: 2210, no: 5390, minOrder: 1, rules: ['Resolved on the official decision statement.'],
    source: { label: 'Central bank decision statement', note: 'Demo source.' },
    resolvedNote: 'Rates were held. Statement published and confirmed.',
  },
  {
    id: 'launch-slip', category: 'tech', status: 'resolved', closesInH: -300, outcome: 'void',
    question: 'Will the Helios app launch on both stores by November 15?',
    yes: 730, no: 640, minOrder: 1, rules: ['Resolved on store listings.'],
    source: { label: 'Store listing pages', note: 'Demo source.' },
    resolvedNote: 'The source did not allow a clear result, so the market was cancelled. Every address can claim its full stake back.',
  },
]

export const DEMO_ADDRESS = '0xDe30c0ffee00000000000000000000000000E001'
export const DEMO_START = Date.now()

export interface Tx {
  id: string
  kind: 'deposit' | 'send' | 'order' | 'claim'
  label: string
  amount: number
  at: number
  status: 'confirmed' | 'pending'
}

export const SEED_HISTORY: Tx[] = [
  { id: 't1', kind: 'order', label: 'YES on Winter Cup semi-final', amount: -25, at: -140, status: 'confirmed' },
  { id: 't2', kind: 'claim', label: 'Claim, Winter Cup semi-final', amount: 61.4, at: -118, status: 'confirmed' },
  { id: 't3', kind: 'deposit', label: 'Deposit from Arc', amount: 200, at: -400, status: 'confirmed' },
  { id: 't4', kind: 'send', label: 'Sent to 0x9c1e…4B7a', amount: -40, at: -520, status: 'confirmed' },
]

/* Helpers */
export const poolOf = (m: Pick<Market, 'yes' | 'no'>) => m.yes + m.no
export const yesShare = (m: Pick<Market, 'yes' | 'no'>) => (poolOf(m) === 0 ? 0.5 : m.yes / poolOf(m))

export function usd(n: number, max = 2) {
  return new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: max }).format(n)
}
export function usd2(n: number) {
  return new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)
}
export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`

export function inH(h: number) {
  return DEMO_START + h * 3_600_000
}
export function dateTime(ts: number) {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' }).format(ts) + ' UTC'
}
export function until(ts: number, now: number) {
  const s = Math.max(0, Math.floor((ts - now) / 1000))
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (d > 0) return `${d}d ${h}h`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m ${s % 60}s`
}
export function ago(h: number) {
  const x = Math.abs(h)
  return x < 24 ? `${Math.round(x)}h ago` : `${Math.round(x / 24)}d ago`
}

/** Payout if `side` wins after adding `amount`, using the pool rule: stake * totalPool / winningSideTotal. */
export function estPayout(m: Market, side: 'yes' | 'no', amount: number, existing = 0) {
  const sideTotal = (side === 'yes' ? m.yes : m.no) + amount
  const pool = poolOf(m) + amount
  return ((existing + amount) * pool) / sideTotal
}

export const NETWORK_FEE = 0.01 // demo estimate, in USDC
