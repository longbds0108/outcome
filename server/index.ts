import crypto from 'node:crypto'
import cookieParser from 'cookie-parser'
import express, { type Request, type Response, type NextFunction } from 'express'
import { SignJWT, createRemoteJWKSet, jwtVerify } from 'jose'
import { getLink, setLink } from './store'

/**
 * Google OAuth (authorization code + PKCE) and wallet-link API.
 * Env: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, SESSION_SECRET (>= 32 chars), APP_ORIGIN (optional).
 * The vite dev server proxies /api to this process and strips the prefix.
 */
const PORT = Number(process.env.PORT ?? 3001)
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET
const SESSION_SECRET = process.env.SESSION_SECRET
const googleReady = Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET && SESSION_SECRET && SESSION_SECRET.length >= 32)

const key = new TextEncoder().encode(SESSION_SECRET ?? 'unset')
const jwks = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))
const ALLOWED_HOST = /^(localhost(:\d+)?|[a-z0-9-]+\.preview\.studio(-staging)?\.arc\.io)$/i

const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '4kb' }))
app.use(cookieParser())

function origin(req: Request): string | undefined {
  if (process.env.APP_ORIGIN) return process.env.APP_ORIGIN.replace(/\/+$/, '')
  const host = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim() ?? req.headers.host
  if (!host || !ALLOWED_HOST.test(host)) return undefined
  const proto = host.startsWith('localhost') ? 'http' : 'https'
  return `${proto}://${host}`
}

const b64url = (buf: Buffer) => buf.toString('base64url')
const walletUsername = (sub: string) => `g_${crypto.createHash('sha256').update(`outcome:google:${sub}`).digest('hex').slice(0, 32)}`

interface SessionPayload {
  u: string
  name?: string
  email?: string
  picture?: string
}

async function readSession(req: Request): Promise<SessionPayload | undefined> {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) return undefined
  try {
    const { payload } = await jwtVerify(header.slice(7), key, { issuer: 'outcome-app', audience: 'session' })
    return payload as unknown as SessionPayload
  } catch {
    return undefined
  }
}

function requireSession(handler: (req: Request, res: Response, s: SessionPayload) => void | Promise<void>) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const s = await readSession(req)
    if (!s) {
      res.status(401).json({ error: 'Chưa đăng nhập' })
      return
    }
    try {
      await handler(req, res, s)
    } catch (e) {
      next(e)
    }
  }
}

app.get('/auth/config', (_req, res) => {
  res.json({ google: googleReady })
})

app.get('/auth/google/start', async (req, res) => {
  const base = origin(req)
  if (!googleReady || !base) {
    res.status(503).send('Đăng nhập Google chưa được cấu hình.')
    return
  }
  const state = b64url(crypto.randomBytes(24))
  const verifier = b64url(crypto.randomBytes(32))
  const challenge = b64url(crypto.createHash('sha256').update(verifier).digest())
  const tx = await new SignJWT({ state, verifier })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer('outcome-app')
    .setAudience('oauth-tx')
    .setExpirationTime('10m')
    .sign(key)
  res.cookie('oauth_tx', tx, { httpOnly: true, secure: base.startsWith('https'), sameSite: 'lax', path: '/', maxAge: 600_000 })
  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID as string,
    redirect_uri: `${base}/api/auth/google/callback`,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    prompt: 'select_account',
  })
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`)
})

const page = (script: string, text: string) =>
  `<!doctype html><meta charset="utf-8"><title>Outcome</title><body style="font-family:sans-serif;padding:2rem"><p>${text}</p><script>${script}</script>`

const post = (msg: object) =>
  `try{window.opener&&window.opener.postMessage(${JSON.stringify(msg).replace(/</g, '\\u003c')},window.location.origin)}catch(e){}window.close()`

app.get('/auth/google/callback', async (req, res) => {
  const fail = (text: string) => res.status(400).type('html').send(page(post({ type: 'outcome-auth', error: text }), text))
  const base = origin(req)
  if (!googleReady || !base) return fail('Đăng nhập Google chưa được cấu hình.')
  try {
    if (typeof req.query.error === 'string') return fail('Bạn đã hủy đăng nhập Google.')
    const code = typeof req.query.code === 'string' ? req.query.code : undefined
    const state = typeof req.query.state === 'string' ? req.query.state : undefined
    const txToken = req.cookies?.oauth_tx as string | undefined
    if (!code || !state || !txToken) return fail('Phiên đăng nhập không hợp lệ. Hãy thử lại.')
    const { payload: tx } = await jwtVerify(txToken, key, { issuer: 'outcome-app', audience: 'oauth-tx' })
    if (tx.state !== state) return fail('Phiên đăng nhập không hợp lệ. Hãy thử lại.')

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: GOOGLE_CLIENT_ID as string,
        client_secret: GOOGLE_CLIENT_SECRET as string,
        redirect_uri: `${base}/api/auth/google/callback`,
        grant_type: 'authorization_code',
        code_verifier: tx.verifier as string,
      }),
    })
    const tokens = (await tokenRes.json()) as { id_token?: string }
    if (!tokenRes.ok || !tokens.id_token) return fail('Google từ chối đăng nhập.')
    const { payload } = await jwtVerify(tokens.id_token, jwks, {
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
      audience: GOOGLE_CLIENT_ID as string,
    })
    if (!payload.sub || payload.email_verified === false) return fail('Tài khoản Google chưa xác minh email.')

    const session = await new SignJWT({
      u: walletUsername(payload.sub),
      name: payload.name as string | undefined,
      email: payload.email as string | undefined,
      picture: payload.picture as string | undefined,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer('outcome-app')
      .setAudience('session')
      .setExpirationTime('12h')
      .sign(key)
    res.clearCookie('oauth_tx', { path: '/' })
    res.type('html').send(page(post({ type: 'outcome-auth', token: session }), 'Đăng nhập thành công. Bạn có thể đóng cửa sổ này.'))
  } catch {
    fail('Không hoàn tất được đăng nhập. Hãy thử lại.')
  }
})

app.get('/auth/me', requireSession((_req, res, s) => {
  res.json({ session: { name: s.name, email: s.email, picture: s.picture, walletUsername: s.u } })
}))

app.get('/wallet/link', requireSession((_req, res, s) => {
  res.json({ address: getLink(s.u) })
}))

app.post('/wallet/link', requireSession((req, res, s) => {
  const address = (req.body as { address?: string } | undefined)?.address
  if (!address || !/^0x[0-9a-fA-F]{40}$/.test(address)) {
    res.status(400).json({ error: 'Địa chỉ ví không hợp lệ' })
    return
  }
  const result = setLink(s.u, address)
  if (result === 'conflict') {
    res.status(409).json({ error: 'Tài khoản này đã liên kết với một ví khác' })
    return
  }
  res.json({ address, status: result })
}))

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('server error', err instanceof Error ? err.message : 'unknown')
  res.status(500).json({ error: 'Lỗi máy chủ' })
})

app.listen(PORT, () => {
  console.log(`api listening on :${PORT} (google ${googleReady ? 'configured' : 'not configured'})`)
})
