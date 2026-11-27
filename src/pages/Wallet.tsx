import { useMemo, useState } from 'react'
import { useDisconnect } from 'wagmi'
import { QRCodeSVG } from 'qrcode.react'
import { encodeFunctionData, erc20Abi, isAddress, type Address } from 'viem'
import { toast } from 'sonner'
import { Icon, type IconName } from '@/components/icons'
import { useConnect } from '@/components/ConnectModal'
import { EmptyState, Overlay, PageTitle, SectionHead, Skeleton, TxLink } from '@/components/ui'
import { useMarkets } from '@/hooks/useMarkets'
import { useUsdcBalance, useGasPrice, nativeToUsdc } from '@/hooks/useUsdc'
import { useUsdcHistory } from '@/hooks/useHistory'
import { useTx } from '@/hooks/useTx'
import { useActiveWallet } from '@/wallet/ActiveWallet'
import { useEmbeddedWallet } from '@/wallet/EmbeddedWallet'
import { CHAIN_NAME, explorerAddress, USDC_ADDRESS } from '@/config/network'
import { formatUsdc, formatUsdcExact, parseUsdcInput, shortAddress } from '@/lib/format'

const TRANSFER_GAS = 100_000n
const AMOUNT_RE = /^\d*\.?\d{0,6}$/
const u2 = (v: bigint) => formatUsdc(v, 2, true)

export default function Wallet() {
  const wallet = useActiveWallet()
  const { open: connect } = useConnect()
  if (!wallet.address) {
    return (
      <div className="oc-stack">
        <PageTitle title="Wallet" />
        <EmptyState icon="wallet" title="Connect to see your USDC" action={<button className="oc-btn oc-btn--primary" onClick={connect}>Connect</button>}>
          Your balance, deposits, sends and order history live here.
        </EmptyState>
      </div>
    )
  }
  return <WalletBody address={wallet.address} kind={wallet.kind} />
}

function WalletBody({ address, kind }: { address: Address; kind: 'evm' | 'embedded' | null }) {
  const { data: balance, isLoading } = useUsdcBalance(address)
  const { disconnect } = useDisconnect()
  const embedded = useEmbeddedWallet()
  const [dep, setDep] = useState(false)
  const [send, setSend] = useState(false)

  const leave = () => (kind === 'evm' ? disconnect() : embedded.deactivate())

  return (
    <div className="oc-stack">
      <PageTitle title="Wallet" />
      <div className="oc-wallet">
        <div className="oc-stack">
          <div className="oc-balance">
            <div className="oc-between"><span className="oc-eyebrow">USDC balance</span><span className="oc-net"><i />{CHAIN_NAME}</span></div>
            {isLoading || balance === undefined ? <Skeleton height={44} style={{ width: 200 }} /> : <div className="oc-balance__n">{u2(balance)}<small>USDC</small></div>}
            <div className="oc-small oc-muted">
              {kind === 'embedded' ? 'In-app wallet · passkey' : 'EVM wallet'} · <a className="oc-data oc-link oc-link--quiet" href={explorerAddress(address)} target="_blank" rel="noreferrer">{shortAddress(address)}</a>
            </div>
            <div className="oc-row" style={{ flexWrap: 'nowrap' }}>
              <button className="oc-btn oc-btn--primary" style={{ flex: 1 }} onClick={() => setDep(true)}><Icon name="deposit" size={18} />Deposit</button>
              <button className="oc-btn oc-btn--ghost" style={{ flex: 1 }} onClick={() => setSend(true)}><Icon name="send" size={18} />Send</button>
            </div>
            <p className="oc-note" style={{ margin: 0 }}>One balance pays for orders and network fees on {CHAIN_NAME}. USDC already in a pool shows under Positions.</p>
          </div>
          <button className="oc-btn oc-btn--ghost oc-btn--sm" onClick={leave}>Disconnect</button>
        </div>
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
    <section className="oc-stack">
      <SectionHead kicker="Activity" title="History" />
      {isLoading && <Skeleton height={180} />}
      {isError && <p className="oc-small oc-muted" style={{ margin: 0 }}>History could not be loaded right now. Try again later.</p>}
      {data && data.items.length === 0 && <p className="oc-small oc-muted" style={{ margin: 0 }}>No USDC transfers in the last {data.window.toLocaleString('en-US')} blocks.</p>}
      {data && data.items.length > 0 && (
        <ul className="oc-hist">
          {data.items.slice(0, 25).map((t) => {
            const market = byAddress.get(t.counterparty.toLowerCase())
            const label = market
              ? `${t.direction === 'out' ? 'Order' : 'Claim'} · ${market.question}`
              : t.direction === 'in' ? `Received from ${shortAddress(t.counterparty)}` : t.direction === 'out' ? `Sent to ${shortAddress(t.counterparty)}` : 'Sent to yourself'
            const icon: IconName = market ? (t.direction === 'out' ? 'yes' : 'pool') : t.direction === 'in' ? 'deposit' : 'send'
            return (
              <li key={`${t.hash}-${t.logIndex}`}>
                <span className="ic"><Icon name={icon} size={20} /></span>
                <span style={{ minWidth: 0 }}>
                  <b style={{ fontWeight: 500, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</b>
                  <small>Block {t.block.toString()} · <TxLink hash={t.hash} label="View" /></small>
                </span>
                <span className={`amt ${t.direction === 'in' ? 'in' : ''}`}>{t.direction === 'in' ? '+' : '−'}{u2(t.value)}</span>
              </li>
            )
          })}
        </ul>
      )}
      {data && <p className="oc-note" style={{ margin: 0 }}>USDC transfers in the last {data.window.toLocaleString('en-US')} blocks, not full history.</p>}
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
        <div className="oc-between"><span className="oc-eyebrow">Network</span><span className="oc-net"><i />{CHAIN_NAME}</span></div>
        <div className="oc-qr"><QRCodeSVG value={address} size={168} level="M" fgColor="#061219" bgColor="#f2eee3" /></div>
        <div className="oc-addr"><code>{address}</code>
          <button className="oc-btn oc-btn--ghost oc-btn--sm" onClick={() => void copy()}><Icon name={copied ? 'check' : 'copy'} size={16} />{copied ? 'Copied' : 'Copy'}</button></div>
        <div className="oc-alert oc-alert--warn"><Icon name="warn" size={18} /><span>Send only USDC on {CHAIN_NAME} to this address. Other tokens or networks can be lost for good.</span></div>
        <p className="oc-note" style={{ margin: 0 }}>Need test USDC? Use the Circle faucet at <a className="oc-link" href="https://faucet.circle.com" target="_blank" rel="noreferrer">faucet.circle.com</a> and pick {CHAIN_NAME}.</p>
      </div>
    </Overlay>
  )
}

function Send({ address, kind, balance, onClose }: { address: Address; kind: 'evm' | 'embedded' | null; balance?: bigint; onClose: () => void }) {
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

  const submit = () => {
    if (!recipient || amount === undefined) return
    void run([{ to: USDC_ADDRESS, data: encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [recipient, amount] }) }])
  }

  const body = (() => {
    if (state.phase === 'signing' || state.phase === 'confirming') {
      return (
        <div className="oc-tx" role="status">
          <span className="oc-tx__ic oc-tx__ic--wait"><Icon name="spinner" size={30} className="oc-spin" /></span>
          <h3 className="oc-display oc-h3" style={{ margin: 0 }}>{state.phase === 'signing' ? (kind === 'embedded' ? 'Approve with your passkey' : 'Confirm in your wallet') : `Confirming on ${CHAIN_NAME}`}</h3>
          <p className="oc-small oc-muted" style={{ margin: 0 }}>Sending {amount !== undefined ? u2(amount) : ''} USDC to {shortAddress(to)}.</p>
          {state.hash && <TxLink hash={state.hash} />}
        </div>
      )
    }
    if (state.phase === 'unknown') {
      return (
        <div className="oc-tx" role="status">
          <span className="oc-tx__ic oc-tx__ic--wait"><Icon name="warn" size={30} /></span>
          <h3 className="oc-display oc-h3" style={{ margin: 0 }}>Result not known yet</h3>
          <p className="oc-small oc-muted" style={{ margin: 0 }}>{state.error} Check it before sending again.</p>
          {state.hash && <TxLink hash={state.hash} />}
          <button className="oc-btn oc-btn--primary oc-btn--block" onClick={() => void recheck()}>Check again</button>
        </div>
      )
    }
    if (state.phase === 'success') {
      return (
        <div className="oc-tx">
          <span className="oc-tx__ic oc-tx__ic--ok"><Icon name="yes" size={32} /></span>
          <h3 className="oc-display oc-h2" style={{ margin: 0 }}>Sent</h3>
          <p className="oc-small oc-muted" style={{ margin: 0 }}>{amount !== undefined ? u2(amount) : ''} USDC is on its way to {shortAddress(to)}.</p>
          {state.hash && <TxLink hash={state.hash} />}
          <button className="oc-btn oc-btn--primary oc-btn--block" onClick={onClose}>Done</button>
        </div>
      )
    }
    if (state.phase === 'error' || state.phase === 'rejected') {
      const failed = state.phase === 'error'
      return (
        <div className="oc-tx">
          <span className="oc-tx__ic oc-tx__ic--err"><Icon name={failed ? 'warn' : 'close'} size={30} /></span>
          <h3 className="oc-display oc-h3" style={{ margin: 0 }}>{failed ? 'Send failed' : 'Request cancelled'}</h3>
          <p className="oc-small oc-muted" style={{ margin: 0 }}>{failed ? `${state.error ?? 'The network rejected the transfer.'} No USDC left your wallet.` : 'You declined the request. Nothing was sent.'}</p>
          <button className="oc-btn oc-btn--primary oc-btn--block" disabled={!ok} onClick={submit}>Try again</button>
          <button className="oc-btn oc-btn--ghost oc-btn--block" onClick={() => { reset(); setReview(false) }}>Edit</button>
        </div>
      )
    }
    if (review && ok && recipient && amount !== undefined) {
      return (
        <div className="oc-stack">
          <dl className="oc-rows">
            <div><dt>To</dt><dd title={recipient}>{shortAddress(recipient)}</dd></div>
            <div><dt>Network</dt><dd>{CHAIN_NAME}</dd></div>
            <div><dt>Amount</dt><dd>{formatUsdcExact(amount)} USDC</dd></div>
            <div><dt>Network fee (est. max)</dt><dd>{fee === undefined ? '…' : `${formatUsdc(fee, 6)} USDC`}</dd></div>
            <div className="total"><dt>Total spend</dt><dd>{total === undefined ? '…' : `${formatUsdc(total, 6)} USDC`}</dd></div>
          </dl>
          <p className="oc-note" style={{ margin: 0 }}>Transfers on {CHAIN_NAME} cannot be reversed. Check the address.</p>
          <button className="oc-btn oc-btn--primary oc-btn--lg oc-btn--block" onClick={submit}>Confirm send</button>
          <button className="oc-btn oc-btn--ghost oc-btn--block" onClick={() => setReview(false)}>Back</button>
        </div>
      )
    }
    const max = balance !== undefined && fee !== undefined && balance > fee ? balance - fee : undefined
    return (
      <div className="oc-stack">
        <label className="oc-field"><span className="oc-eyebrow">Recipient address on {CHAIN_NAME}</span>
          <input className="oc-input oc-data" placeholder="0x…" value={to} autoComplete="off" spellCheck={false} onChange={(e) => setTo(e.target.value.trim())} aria-invalid={Boolean(to) && (!recipient || self || sink)} /></label>
        {to && !recipient && <div className="oc-alert oc-alert--err"><Icon name="warn" size={18} />Enter a full 42-character address starting with 0x.</div>}
        {self && <div className="oc-alert oc-alert--err"><Icon name="warn" size={18} />That is your own address.</div>}
        {sink && <div className="oc-alert oc-alert--err"><Icon name="warn" size={18} />Do not send USDC to the USDC contract or the zero address.</div>}
        <label className="oc-field"><span className="oc-eyebrow">Amount</span>
          <div className="oc-amount"><input inputMode="decimal" placeholder="0.00" value={amt} aria-label="USDC amount" onChange={(e) => AMOUNT_RE.test(e.target.value) && setAmt(e.target.value)} /><b>USDC</b></div></label>
        {max !== undefined && <div className="oc-quick"><button onClick={() => setAmt(formatUsdcExact(max))}>Max</button></div>}
        <div className="oc-small oc-muted">Balance <span className="oc-data oc-ivory">{balance === undefined ? '…' : `${u2(balance)} USDC`}</span></div>
        {broke && <div className="oc-alert oc-alert--err"><Icon name="warn" size={18} />Not enough USDC for the amount plus the network fee.</div>}
        <button className="oc-btn oc-btn--primary oc-btn--lg oc-btn--block" disabled={!ok} onClick={() => setReview(true)}>Review send</button>
      </div>
    )
  })()

  return <Overlay title="Send USDC" onClose={onClose}>{body}</Overlay>
}
