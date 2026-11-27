import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPublicClient, type Address, type Hex } from 'viem'
import {
  createBundlerClient,
  toWebAuthnAccount,
  type P256Credential,
  type SmartAccount,
  type WebAuthnAccount,
} from 'viem/account-abstraction'
import {
  WebAuthnMode,
  toCircleSmartAccount,
  toModularTransport,
  toPasskeyTransport,
  toWebAuthnCredential,
} from '@circle-fin/modular-wallets-core'
import { CIRCLE_CLIENT_KEY, CIRCLE_CLIENT_URL, USE_PAYMASTER, arcChain } from '@/config/network'
import { api, setSessionToken, getSessionToken } from '@/lib/api'
import { parseOnchainError, isUserRejection } from '@/lib/errors'
import type { Call, ExecCallbacks } from '@/wallet/types'

export interface Session {
  name?: string
  email?: string
  picture?: string
  /** Opaque, stable username used for the passkey. Never the raw Google ID. */
  walletUsername: string
}

interface EmbeddedCtx {
  /** Circle client key present in .env. */
  passkeysConfigured: boolean
  /** Server reports Google OAuth credentials present. undefined while loading. */
  googleConfigured: boolean | undefined
  session: Session | null
  linkedAddress?: Address
  account?: SmartAccount
  busy: boolean
  error?: string
  signInWithGoogle: () => void
  signOut: () => void
  createWallet: () => Promise<void>
  openWallet: () => Promise<void>
  /** Drop the in-memory smart account (used when an EVM wallet takes over). */
  deactivate: () => void
  send: (calls: Call[], cb?: ExecCallbacks) => Promise<Hex>
}

const Ctx = createContext<EmbeddedCtx | null>(null)

const credKey = (username: string) => `outcome.credential.${username}`

export function EmbeddedWalletProvider({ children }: { children: ReactNode }) {
  const [googleConfigured, setGoogleConfigured] = useState<boolean | undefined>()
  const [session, setSession] = useState<Session | null>(null)
  const [linkedAddress, setLinkedAddress] = useState<Address>()
  const [account, setAccount] = useState<SmartAccount>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const popupRef = useRef<Window | null>(null)

  const clients = useMemo(() => {
    if (!CIRCLE_CLIENT_KEY) return undefined
    const modular = toModularTransport(`${CIRCLE_CLIENT_URL}/arcTestnet`, CIRCLE_CLIENT_KEY)
    return {
      passkey: toPasskeyTransport(CIRCLE_CLIENT_URL, CIRCLE_CLIENT_KEY),
      publicClient: createPublicClient({ chain: arcChain, transport: modular }),
      bundler: createBundlerClient({ chain: arcChain, transport: modular }),
    }
  }, [])

  const loadSession = useCallback(async () => {
    if (!getSessionToken()) {
      setSession(null)
      setLinkedAddress(undefined)
      return
    }
    try {
      const me = await api<{ session: Session }>('/auth/me')
      setSession(me.session)
      const link = await api<{ address?: Address }>('/wallet/link')
      setLinkedAddress(link.address)
    } catch {
      setSessionToken(null)
      setSession(null)
      setLinkedAddress(undefined)
    }
  }, [])

  useEffect(() => {
    api<{ google: boolean }>('/auth/config')
      .then((c) => setGoogleConfigured(c.google))
      .catch(() => setGoogleConfigured(false))
    void loadSession()
  }, [loadSession])

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return
      const data = e.data as { type?: string; token?: string; error?: string } | null
      if (data?.type !== 'outcome-auth') return
      if (data.token) {
        setSessionToken(data.token)
        setError(undefined)
        void loadSession()
      } else if (data.error) {
        setError(data.error)
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [loadSession])

  const signInWithGoogle = useCallback(() => {
    setError(undefined)
    popupRef.current = window.open('/api/auth/google/start', 'outcome-google', 'width=480,height=640')
    if (!popupRef.current) setError('Your browser blocked the sign-in window. Allow pop-ups and try again.')
  }, [])

  const deactivate = useCallback(() => setAccount(undefined), [])

  const signOut = useCallback(() => {
    setSessionToken(null)
    setSession(null)
    setLinkedAddress(undefined)
    setAccount(undefined)
  }, [])

  const toAccount = useCallback(
    async (credential: P256Credential, name: string) => {
      if (!clients) throw new Error('Passkeys are not configured')
      return toCircleSmartAccount({
        client: clients.publicClient,
        owner: toWebAuthnAccount({ credential }) as WebAuthnAccount,
        name,
      })
    },
    [clients],
  )

  const run = useCallback(async (fn: () => Promise<void>) => {
    setBusy(true)
    setError(undefined)
    try {
      await fn()
    } catch (e) {
      if (!isUserRejection(e)) setError(parseOnchainError(e))
    } finally {
      setBusy(false)
    }
  }, [])

  const createWallet = useCallback(
    () =>
      run(async () => {
        if (!clients || !session) return
        if (linkedAddress) throw new Error('This account already has a wallet. Use Open wallet.')
        const credential = await toWebAuthnCredential({
          transport: clients.passkey,
          mode: WebAuthnMode.Register,
          username: session.walletUsername,
        })
        const acc = await toAccount(credential, session.name ?? 'Outcome')
        // Persist the link first so a lost passkey never silently creates a second wallet.
        await api('/wallet/link', { method: 'POST', body: JSON.stringify({ address: acc.address }) })
        localStorage.setItem(credKey(session.walletUsername), JSON.stringify(credential))
        setLinkedAddress(acc.address)
        setAccount(acc)
      }),
    [clients, linkedAddress, run, session, toAccount],
  )

  const openWallet = useCallback(
    () =>
      run(async () => {
        if (!clients || !session) return
        if (!linkedAddress) throw new Error('This account has no wallet yet. Create one with a passkey.')
        const cached = localStorage.getItem(credKey(session.walletUsername))
        const credential: P256Credential = cached
          ? (JSON.parse(cached) as P256Credential)
          : await toWebAuthnCredential({ transport: clients.passkey, mode: WebAuthnMode.Login })
        const acc = await toAccount(credential, session.name ?? 'Outcome')
        if (acc.address.toLowerCase() !== linkedAddress.toLowerCase()) {
          localStorage.removeItem(credKey(session.walletUsername))
          throw new Error('This passkey does not match the wallet linked to your Google account. Use the passkey you created.')
        }
        localStorage.setItem(credKey(session.walletUsername), JSON.stringify(credential))
        setAccount(acc)
      }),
    [clients, linkedAddress, run, session, toAccount],
  )

  const send = useCallback(
    async (calls: Call[], cb?: ExecCallbacks): Promise<Hex> => {
      if (!clients || !account) throw new Error('In-app wallet is not ready')
      cb?.onSigning?.(0, 1)
      const userOpHash = await clients.bundler.sendUserOperation({
        account,
        calls: calls.map((c) => ({ to: c.to, data: c.data, value: c.value })),
        paymaster: USE_PAYMASTER ? true : undefined,
      })
      cb?.onSubmitted?.(userOpHash)
      const { receipt, success } = await clients.bundler.waitForUserOperationReceipt({ hash: userOpHash })
      if (!success) throw new Error('reverted')
      return receipt.transactionHash
    },
    [account, clients],
  )

  const value: EmbeddedCtx = {
    passkeysConfigured: Boolean(CIRCLE_CLIENT_KEY),
    googleConfigured,
    session,
    linkedAddress,
    account,
    busy,
    error,
    signInWithGoogle,
    signOut,
    createWallet,
    openWallet,
    deactivate,
    send,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useEmbeddedWallet(): EmbeddedCtx {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useEmbeddedWallet must be used inside EmbeddedWalletProvider')
  return ctx
}
