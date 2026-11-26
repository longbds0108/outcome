import { mkdirSync, readFileSync, renameSync, writeFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Minimal wallet-link store: Google account (opaque username) -> embedded wallet address.
 * One link per account, never overwritten, so a lost passkey cannot silently create a second wallet.
 * Swap for PostgreSQL before holding real funds or running more than one server instance.
 */
const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'data')
const FILE = path.join(DIR, 'wallet-links.json')

type Links = Record<string, { address: string; createdAt: number }>

function load(): Links {
  if (!existsSync(FILE)) return {}
  try {
    return JSON.parse(readFileSync(FILE, 'utf8')) as Links
  } catch {
    return {}
  }
}

export function getLink(username: string): string | undefined {
  return load()[username]?.address
}

export type SetLinkResult = 'created' | 'same' | 'conflict'

export function setLink(username: string, address: string): SetLinkResult {
  const links = load()
  const existing = links[username]
  if (existing) return existing.address.toLowerCase() === address.toLowerCase() ? 'same' : 'conflict'
  links[username] = { address, createdAt: Date.now() }
  mkdirSync(DIR, { recursive: true })
  const tmp = `${FILE}.${process.pid}.tmp`
  writeFileSync(tmp, JSON.stringify(links, null, 2))
  renameSync(tmp, FILE)
  return 'created'
}
