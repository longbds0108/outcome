import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { encodeFunctionData, erc20Abi, isAddress, type Address } from 'viem'
import { toast } from 'sonner'
import { GoogleMark, Icon, type IconName } from '@/components/icons'
import { useConnect } from '@/components/ConnectModal'
import { useLeave } from '@/components/Layout'
import { AddressLink, EmptyState, Overlay, PageHead, SectionHead, Skeleton, TxLink } from '@/components/ui'
import { useMarkets, usePositions } from '@/hooks/useMarkets'
import { useEquityHistory, positionsValue, valueAt } from '@/hooks/useEquity'
import { useNow } from '@/hooks/useNow'
import { DESKTOP, useMediaQuery } from '@/hooks/useMediaQuery'
import EquityChart, { RANGES, type RangeId } from '@/components/EquityChart'
import { hasStake } from '@/components/PositionCard'
import { phaseOf } from '@/contracts/types'
import { useUsdcBalance, useGasPrice, nativeToUsdc } from '@/hooks/useUsdc'
import { useUsdcHistory } from '@/hooks/useHistory'
import { useTx } from '@/hooks/useTx'
import { useActiveWallet } from '@/wallet/ActiveWallet'
import type { WalletKind } from '@/wallet/types'
import { CHAIN_NAME, USDC_ADDRESS } from '@/config/network'
import { formatCloseTime, formatUsdc, formatUsdcExact, parseUsdcInput, shortAddress } from '@/lib/format'

const TRANSFER_GAS = 100_000n
const AMOUNT_RE = /^\d*\.?\d{0,6}$/
const u2 = (v: bigint) => formatUsdc(v, 2, true)
const fee4 = (v: bigint) => formatUsdc(v, 4, true)


export default function Wallet() {
  const wallet = useActiveWallet()
  const { open: connect } = useConnect()
  if (!wallet.address || !wallet.kind) {
    return (
      <div className="oc-stack oc-stack--lg">
        <PageHead title="Wallet" />
        <EmptyState icon="wallet" title="Connect to see your USDC" action={<button className="oc-btn oc-btn--primary" onClick={connect}>Get started</button>}>
          Connect an EVM wallet or continue with Google. Your balance, deposits and activity show here.
        </EmptyState>
      </div>
    )
  }
  return <WalletBody address={wallet.address} kind={wallet.kind} />
}

function WalletBody({ address, kind }: { address: Address; kind: WalletKind }) {
  const { data: balance, isLoading } = useUsdcBalance(address)
  const { data: markets } = useMarkets()
  const { data: positions } = usePositions(markets, address)
  const now = useNow()
  const desktop = useMediaQuery(DESKTOP)
  const equity = useEquityHistory(address, markets, positions)
  const leave = useLeave()
  const [dep, setDep] = useState(false)
  const [send, setSend] = useState(false)
  const [range, setRange] = useState<RangeId>('1W')

  const inPositions = positionsValue(markets, positions, now)
  const live = { available: balance ?? 0n, total: (balance ?? 0n) + inPositions }
  const ready = balance !== undefined && (markets === undefined || positions !== undefined || !markets.length)

  // Change over the selected range: from the value at the range start to now.
  const span = RANGES.find((r) => r.id === range)!.seconds
  const s = equity.series
  const startPoint = s ? valueAt(s.points, Math.max(now - span, s.since ?? -Infinity), { t: -Infinity, total: s.opening, available: s.opening }) : undefined
  const from = startPoint?.total
  const delta = from !== undefined ? live.total - from : undefined
  const pct = from !== undefined && from > 0n && delta !== undefined ? Number((delta * 10_000n) / from) / 100 : undefined

  const stakes = (markets ?? []).filter((m) => hasStake(positions?.[m.address]))
  const openCount = stakes.filter((m) => phaseOf(m, now) === 'open').length
  const waitCount = stakes.filter((m) => phaseOf(m, now) === 'wait').length
  const toClaim = stakes.reduce((sum, m) => sum + (positions![m.address].claimed ? 0n : positions![m.address].claimable), 0n)

  return (
    <div className="oc-stack oc-stack--lg">
      <PageHead title="Wallet" />

      <section className="oc-equity" aria-labelledby="equity-title">
        <div className="oc-equity__head">
          <span id="equity-title" className="oc-equity__title" title="Wallet balance plus USDC in positions. Open positions count at the amount staked; settled ones at their payout until claimed.">
            Total equity <Icon name="about" size={16} />
          </span>
          <div className="oc-range" role="group" aria-label="Time range">
            {RANGES.map((r) => (
              <button key={r.id} type="button" aria-pressed={range === r.id} onClick={() => setRange(r.id)}>{r.label}</button>
            ))}
          </div>
        </div>

        {ready ? (
          <div className="oc-stack oc-stack--sm" style={{ gap: 4 }}>
            <div className="oc-equity__value">
              <b>{formatUsdc(live.total, 2, true)}</b><small>USDC</small>
              {delta !== undefined && (
                <span className={`oc-change oc-change--${delta > 0n ? 'up' : delta < 0n ? 'down' : 'flat'}`} title={`Change over ${range}`}>
                  {delta > 0n ? '↗' : delta < 0n ? '↘' : '→'}{' '}
                  {pct !== undefined ? `${Math.abs(pct).toFixed(2)}%` : `${delta < 0n ? '−' : '+'}${formatUsdc(delta < 0n ? -delta : delta, 2, true)} USDC`}
                  <span className="oc-xs oc-muted" style={{ fontWeight: 500, marginLeft: 6 }}>
                    {pct !== undefined ? `${delta < 0n ? '−' : '+'}${formatUsdc(delta < 0n ? -delta : delta, 2, true)} USDC · ` : ''}{range}
                  </span>
                </span>
              )}
            </div>
            <span className="oc-small oc-muted">On {CHAIN_NAME} · <span className="oc-mono">{shortAddress(address)}</span></span>
          </div>
        ) : (
          <Skeleton line height={42} width={260} />
        )}

        {s ? (
          <div style={{ opacity: equity.isFetching && !equity.isLoading ? 0.7 : 1, transition: 'opacity .2s' }}>
            <EquityChart points={s.points} opening={s.opening} since={s.since} range={range} now={now} live={live} compactHeight={!desktop} />
          </div>
        ) : equity.isError ? (
          <div className="oc-empty" style={{ padding: 32 }}>
            <Icon name="warn" size={24} />
            <b>History is not available right now</b>
            <span className="oc-small">The chart reads balance history from the Arc explorer. Your balance above is read from chain.</span>
            <button className="oc-btn oc-btn--secondary oc-btn--sm" onClick={() => void equity.refetch()}>Try again</button>
          </div>
        ) : (
          <Skeleton height={desktop ? 330 : 260} />
        )}
      </section>

      <div className="oc-accounts">
        <section className="oc-account">
          <div className="oc-account__head"><Icon name="wallet" size={20} />Wallet balance</div>
          {isLoading || balance === undefined ? <Skeleton line height={34} width={180} /> : <div className="oc-account__n">{u2(balance)}<small>USDC</small></div>}
          <p className="oc-small oc-muted" style={{ margin: 0 }}>Available for new positions and network fees.</p>
          <div className="oc-row">
            <button className="oc-btn oc-btn--primary oc-btn--sm" onClick={() => setDep(true)}><Icon name="deposit" size={16} />Deposit</button>
            <button className="oc-btn oc-btn--secondary oc-btn--sm" onClick={() => setSend(true)}><Icon name="send" size={16} />Send</button>
          </div>
        </section>
        <section className="oc-account">
          <div className="oc-account__head"><Icon name="portfolio" size={20} />In positions</div>
          {positions === undefined && markets?.length ? <Skeleton line height={34} width={180} /> : <div className="oc-account__n">{u2(inPositions)}<small>USDC</small></div>}
          <p className="oc-small oc-muted" style={{ margin: 0 }}>
            {stakes.length === 0
              ? 'No positions yet.'
              : [openCount && `${openCount} open`, waitCount && `${waitCount} awaiting result`, toClaim > 0n && `${u2(toClaim)} USDC ready to claim`].filter(Boolean).join(' · ') || 'All positions settled.'}
          </p>
          <div className="oc-row">
            <Link to="/positions" className="oc-btn oc-btn--secondary oc-btn--sm">View my positions<Icon name="next" size={16} /></Link>
          </div>
        </section>
      </div>

      <div className="oc-wallet-grid">
        <section className="oc-label-block">
          <span className="oc-eyebrow">Connected wallet</span>
          <div className="oc-wallet-type">
            <span className="oc-option__ic" style={kind === 'embedded' ? { background: '#fff' } : undefined}>{kind === 'embedded' ? <GoogleMark /> : <Icon name="evm" size={20} />}</span>
            <span style={{ minWidth: 0 }}>
              <b>{kind === 'embedded' ? 'In-app wallet' : 'EVM wallet'}</b>
              <small>{kind === 'embedded' ? 'Signed in with Google · approvals by passkey' : 'Connected through RainbowKit · approvals in your wallet app'}</small>
            </span>
          </div>
          <dl className="oc-rows">
            <div><dt>Address</dt><dd><AddressLink address={address} /></dd></div>
            <div><dt>Network</dt><dd>{CHAIN_NAME}</dd></div>
            <div><dt>Signs with</dt><dd>{kind === 'embedded' ? 'Passkey' : 'Your wallet app'}</dd></div>
          </dl>
          <button className="oc-btn oc-btn--ghost oc-btn--block" onClick={leave}><Icon name="logout" size={18} />Disconnect</button>
        </section>
        <History address={address} />
      </div>
      {dep && <Deposit address={address} onClose={() => setDep(false)} />}
      {send && <Send address={address} kind={kind} balance={balance} onClose={() => setSend(false)} />}
    </div>
  )
}

function History({ address }: { address: Address }) {
  const { data, isLoading, isError } = useUsdcHistory(address)
  const { data: markets } = useMarkets()
  const byAddress = useMemo(() => new Map((markets ?? []).map((m) => [m.address.toLowerCase(), m])), [markets])

  return (
    <section className="oc-label-block">
      <SectionHead title="Activity" sub="Recent USDC transfers in and out of this wallet." />
      {isLoading && <div className="oc-stack oc-stack--sm">{[0, 1, 2, 3].map((i) => <Skeleton key={i} height={56} />)}</div>}
      {isError && <p className="oc-small oc-muted" style={{ margin: 0 }}>Activity could not be loaded right now. Try again later.</p>}
      {data && data.items.length === 0 && <p className="oc-small oc-muted" style={{ margin: 0 }}>{data.full ? 'No USDC transfers yet.' : `No USDC transfers in the last ${data.window.toLocaleString('en-US')} blocks.`}</p>}
      {data && data.items.length > 0 && (
        <ul className="oc-hist">
          {data.items.slice(0, 25).map((t) => {
            const market = byAddress.get(t.counterparty.toLowerCase())
            const label = market
              ? `${t.direction === 'out' ? 'Position' : 'Claim'} · ${market.question}`
              : t.direction === 'in' ? `Received from ${shortAddress(t.counterparty)}` : t.direction === 'out' ? `Sent to ${shortAddress(t.counterparty)}` : 'Sent to yourself'
            const icon: IconName = market ? (t.direction === 'out' ? 'pool' : 'yes') : t.direction === 'in' ? 'deposit' : 'send'
            return (
              <li key={`${t.hash}-${t.logIndex}`}>
                <span className="ic"><Icon name={icon} size={20} /></span>
                <span style={{ minWidth: 0 }}>
                  <b title={label}>{label}</b>
                  <small>{t.time ? formatCloseTime(t.time, false) : `Block ${t.block.toString()}`} · <TxLink hash={t.hash} label="View" /></small>
                </span>
                <span className={`amt ${t.direction === 'in' ? 'in' : ''}`}>{t.direction === 'in' ? '+' : '−'}{u2(t.value)}</span>
              </li>
            )
          })}
        </ul>
      )}
      {data && !data.full && <p className="oc-note">USDC transfers in the last {data.window.toLocaleString('en-US')} blocks, not full history.</p>}
    </section>
  )
}

function Deposit({ address, onClose }: { address: Address; onClose: () => void }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address)
      setCopied(true)
      toast.success('Address copied')
      setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error('Copy failed. Select the address and copy it by hand.')
    }
  }
  return (
    <Overlay title="Deposit USDC" onClose={onClose}>
      <div className="oc-stack">
        <div className="oc-between"><span className="oc-small oc-muted">Receive on</span><span className="oc-net"><i />{CHAIN_NAME}</span></div>
        <div className="oc-qr"><QRCodeSVG value={address} size={176} level="M" fgColor="#0b1020" bgColor="#f4f7ff" /></div>
        <div className="oc-addr">
          <span className="oc-xs oc-muted">Your address on {CHAIN_NAME}</span>
          <code>{address}</code>
        </div>
        <button className="oc-btn oc-btn--primary oc-btn--block" onClick={() => void copy()}><Icon name={copied ? 'check' : 'copy'} size={18} />{copied ? 'Copied' : 'Copy address'}</button>
        <div className="oc-alert oc-alert--warn"><Icon name="warn" size={18} /><span>Send only USDC on {CHAIN_NAME} to this address. Other tokens or networks can be lost for good.</span></div>
        <p className="oc-note">Need test USDC? Use the Circle faucet at <a className="oc-link" href="https://faucet.circle.com" target="_blank" rel="noreferrer">faucet.circle.com</a> and pick {CHAIN_NAME}.</p>
      </div>
    </Overlay>
  )
}

function Send({ address, kind, balance, onClose }: { address: Address; kind: WalletKind; balance?: bigint; onClose: () => void }) {
  const [to, setTo] = useState('')
  const [amt, setAmt] = useState('')
  const [review, setReview] = useState(false)
  const { state, run, recheck, reset } = useTx()
  const { data: gasPrice } = useGasPrice()

  const amount = parseUsdcInput(amt)
  const recipient = isAddress(to) ? (to as Address) : undefined
  const self = Boolean(recipient && recipient.toLowerCase() === address.toLowerCase())
  const sink = Boolean(recipient && (recipient.toLowerCase() === USDC_ADDRESS.toLowerCase() || /^0x0{40}$/i.test(recipient)))
  const fee = gasPrice === undefined ? undefined : nativeToUsdc(gasPrice * TRANSFER_GAS)
  const total = amount !== undefined && fee !== undefined ? amount + fee : undefined
  const broke = total !== undefined && balance !== undefined && total > balance
  const ok = Boolean(recipient) && !self && !sink && amount !== undefined && fee !== undefined && !broke
  const addrError = to && !recipient ? 'Enter a full 42-character address starting with 0x.' : self ? 'That is your own address.' : sink ? 'Do not send USDC to the USDC contract or the zero address.' : undefined

  const submit = () => {
    if (!recipient || amount === undefined) return
    void run([{ to: USDC_ADDRESS, data: encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [recipient, amount] }) }])
  }

  const body = (() => {
    if (state.phase === 'signing' || state.phase === 'confirming') {
      return (
        <div className="oc-tx" role="status" aria-live="polite">
          <span className="oc-tx__ic oc-tx__ic--wait"><Icon name="spinner" size={28} className="oc-spin" /></span>
          <h3 className="oc-h3">{state.phase === 'signing' ? (kind === 'embedded' ? 'Approve with your passkey' : 'Confirm in your wallet') : `Confirming on ${CHAIN_NAME}`}</h3>
          <p className="oc-small oc-muted" style={{ margin: 0 }}>Sending {amount !== undefined ? u2(amount) : ''} USDC to <span className="oc-mono">{shortAddress(to)}</span>.</p>
          {state.hash && <TxLink hash={state.hash} />}
        </div>
      )
    }
    if (state.phase === 'unknown') {
      return (
        <div className="oc-tx" role="status">
          <span className="oc-tx__ic oc-tx__ic--warn"><Icon name="warn" size={28} /></span>
          <h3 className="oc-h3">Result not known yet</h3>
          <p className="oc-small oc-muted" style={{ margin: 0 }}>{state.error} Check it before sending again.</p>
          {state.hash && <TxLink hash={state.hash} />}
          <button className="oc-btn oc-btn--primary oc-btn--block" onClick={() => void recheck()}>Check again</button>
        </div>
      )
    }
    if (state.phase === 'success') {
      return (
        <div className="oc-tx">
          <span className="oc-tx__ic oc-tx__ic--ok"><Icon name="yes" size={30} /></span>
          <h3 className="oc-h2">Sent</h3>
          <p className="oc-small oc-muted" style={{ margin: 0 }}>{amount !== undefined ? u2(amount) : ''} USDC sent to <span className="oc-mono">{shortAddress(to)}</span>.</p>
          {state.hash && <TxLink hash={state.hash} />}
          <button className="oc-btn oc-btn--primary oc-btn--block" onClick={onClose}>Done</button>
        </div>
      )
    }
    if (state.phase === 'error' || state.phase === 'rejected') {
      const failed = state.phase === 'error'
      return (
        <div className="oc-tx">
          <span className="oc-tx__ic oc-tx__ic--err"><Icon name={failed ? 'warn' : 'close'} size={28} /></span>
          <h3 className="oc-h3">{failed ? 'Send failed' : 'Request declined'}</h3>
          <p className="oc-small oc-muted" style={{ margin: 0 }}>{failed ? `${state.error ?? 'The network rejected the transfer.'} No USDC left your wallet.` : 'You declined the request. Nothing was sent.'}</p>
          <button className="oc-btn oc-btn--primary oc-btn--block" disabled={!ok} onClick={submit}>Try again</button>
          <button className="oc-btn oc-btn--ghost oc-btn--block" onClick={() => { reset(); setReview(false) }}>Edit</button>
        </div>
      )
    }
    if (review && ok && recipient && amount !== undefined) {
      return (
        <div className="oc-stack">
          <button className="oc-crumb" onClick={() => setReview(false)}><Icon name="back" size={16} />Edit</button>
          <h3 className="oc-h2" style={{ marginTop: -8 }}>Review send</h3>
          <dl className="oc-rows">
            <div><dt>To</dt><dd className="oc-mono" title={recipient}>{shortAddress(recipient)}</dd></div>
            <div><dt>Network</dt><dd>{CHAIN_NAME}</dd></div>
            <div><dt>Amount</dt><dd>{formatUsdcExact(amount)} USDC</dd></div>
            <div><dt>Network fee</dt><dd>{fee === undefined ? '…' : `${fee4(fee)} USDC`}<small>Estimated maximum</small></dd></div>
            <div className="total"><dt>Total</dt><dd>{total === undefined ? '…' : `${fee4(total)} USDC`}</dd></div>
          </dl>
          <div className="oc-alert oc-alert--warn"><Icon name="warn" size={18} /><span>Transfers on {CHAIN_NAME} cannot be reversed. Check the address.</span></div>
          <button className="oc-btn oc-btn--primary oc-btn--lg oc-btn--block" onClick={submit}>Confirm send</button>
        </div>
      )
    }
    const max = balance !== undefined && fee !== undefined && balance > fee ? balance - fee : undefined
    return (
      <div className="oc-stack">
        <label className="oc-field">
          <span className="oc-label">Recipient address on {CHAIN_NAME}</span>
          <input className="oc-input oc-mono" placeholder="0x…" value={to} autoComplete="off" spellCheck={false} onChange={(e) => setTo(e.target.value.trim())} aria-invalid={Boolean(addrError)} />
          {addrError && <span className="oc-xs" style={{ color: 'var(--color-danger)' }}>{addrError}</span>}
        </label>
        <div className="oc-field">
          <div className="oc-between">
            <label className="oc-label" htmlFor="send-amt">Amount</label>
            <span className="oc-xs oc-muted">Available <b className="oc-strong oc-num">{balance === undefined ? '…' : u2(balance)}</b> USDC</span>
          </div>
          <div className="oc-amount" data-invalid={broke}>
            <input id="send-amt" inputMode="decimal" placeholder="0.00" value={amt} onChange={(e) => AMOUNT_RE.test(e.target.value) && setAmt(e.target.value)} />
            <button type="button" className="oc-btn oc-btn--quiet oc-btn--sm" disabled={max === undefined} onClick={() => max !== undefined && setAmt(formatUsdcExact(max))}>Max</button>
            <b>USDC</b>
          </div>
          {broke && <span className="oc-xs" style={{ color: 'var(--color-danger)' }}>Not enough USDC for the amount plus the network fee.</span>}
        </div>
        <dl className="oc-rows">
          <div><dt>Network fee</dt><dd>{fee === undefined ? '…' : `≈ ${fee4(fee)} USDC`}</dd></div>
        </dl>
        <button className="oc-btn oc-btn--primary oc-btn--lg oc-btn--block" disabled={!ok} onClick={() => setReview(true)}>Review send</button>
      </div>
    )
  })()

  return <Overlay title="Send USDC" onClose={onClose}>{body}</Overlay>
}
