import { useMemo, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { encodeFunctionData, erc20Abi, isAddress, type Address } from 'viem'
import { ArrowDownLeft, ArrowUpRight, Copy, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { TokenUSDC } from '@web3icons/react'
import ConnectSheet from '@/components/ConnectSheet'
import Segmented from '@/components/Segmented'
import { AnimatedNumber, Reveal } from '@/components/Odds'
import { EmptyState, PageHeading, Skeleton, TxLink, TxStatus } from '@/components/ui'
import { useUsdcBalance, useGasPrice, nativeToUsdc } from '@/hooks/useUsdc'
import { useUsdcHistory } from '@/hooks/useHistory'
import { useTx } from '@/hooks/useTx'
import { useActiveWallet } from '@/wallet/ActiveWallet'
import { CHAIN_NAME, USDC_ADDRESS } from '@/config/network'
import { formatUsdc, formatUsdcExact, parseUsdcInput, shortAddress } from '@/lib/format'

const TRANSFER_GAS = 100_000n

export default function Wallet() {
  const wallet = useActiveWallet()
  const [sheet, setSheet] = useState(false)

  if (!wallet.address) {
    return (
      <div className="space-y-5">
        <PageHeading title="Ví" kicker="Wallet" />
        <EmptyState title="Kết nối để xem ví" action={<button className="btn-primary" onClick={() => setSheet(true)}>Kết nối</button>}>
          Dùng ví EVM hoặc đăng nhập Google để nạp, gửi USDC và xem lịch sử.
        </EmptyState>
        <ConnectSheet open={sheet} onClose={() => setSheet(false)} />
      </div>
    )
  }
  return <WalletBody address={wallet.address} kind={wallet.kind} />
}

type WalletTab = 'deposit' | 'send' | 'history'

function WalletBody({ address, kind }: { address: Address; kind: 'evm' | 'embedded' | null }) {
  const { data: balance, isLoading } = useUsdcBalance(address)
  const [tab, setTab] = useState<WalletTab>('deposit')

  const copy = async () => {
    await navigator.clipboard.writeText(address)
    toast.success('Đã sao chép địa chỉ')
  }

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <PageHeading title="Ví" kicker="Wallet" />

      <Reveal>
        <section className="card relative overflow-hidden p-6">
          <div className="accent-strip absolute inset-x-0 top-0" />
          <div className="mb-4 flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-xs font-semibold text-muted">
              <TokenUSDC variant="branded" size={20} /> USDC khả dụng
            </span>
            <span className="pill px-3 py-1 text-xs font-semibold text-ink-2">{kind === 'embedded' ? 'Ví Google (passkey)' : 'Ví EVM'}</span>
          </div>
          <div className="flex items-baseline gap-2">
            {isLoading || balance === undefined ? (
              <Skeleton className="h-12 w-44" />
            ) : (
              <span className="display text-5xl tabular-nums">
                <AnimatedNumber value={Number(balance) / 1e6} format={(n) => formatUsdc(BigInt(Math.round(n * 1e6)), 6)} />
              </span>
            )}
            <span className="text-lg font-semibold text-subtle">USDC</span>
          </div>
          <p className="mt-2 text-xs text-muted">
            {CHAIN_NAME}. Một số dư duy nhất cho cả đặt lệnh và phí mạng. Vị thế đã vào pool nằm ở trang Vị thế.
          </p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <button className="btn-primary" onClick={() => setTab('deposit')}><ArrowDownLeft className="size-4" /> Nạp</button>
            <button className="btn-ghost" onClick={() => setTab('send')}><ArrowUpRight className="size-4" /> Gửi</button>
          </div>
        </section>
      </Reveal>

      <Segmented
        groupId="wallet"
        value={tab}
        onChange={setTab}
        full
        options={[
          { id: 'deposit', label: 'Nạp' },
          { id: 'send', label: 'Gửi' },
          { id: 'history', label: 'Lịch sử' },
        ]}
      />

      {tab === 'deposit' && (
        <Reveal key="deposit">
          <section className="card space-y-4 p-6">
            <h2 className="label !text-ink">Nạp USDC</h2>
            <div className="flex flex-col items-center gap-4">
              <div className="bg-white p-3">
                <QRCodeSVG value={address} size={176} level="M" fgColor="#111015" />
              </div>
              <p className="mono break-all rounded-xl bg-well px-3 py-2 text-center text-xs leading-relaxed">{address}</p>
              <button className="btn-ghost" onClick={() => void copy()}><Copy className="size-4" /> Sao chép địa chỉ</button>
              <p className="text-center text-xs text-muted">
                Chỉ gửi USDC trên {CHAIN_NAME} tới địa chỉ này. Tiền gửi qua mạng khác sẽ không về ví. Cần USDC thử nghiệm? Dùng nút Get test USDC ở thanh bên của Arc Studio.
              </p>
            </div>
          </section>
        </Reveal>
      )}
      {tab === 'send' && <Reveal key="send"><SendForm address={address} balance={balance} /></Reveal>}
      {tab === 'history' && <Reveal key="history"><History address={address} /></Reveal>}
    </div>
  )
}

function SendForm({ address, balance }: { address: Address; balance: bigint | undefined }) {
  const [to, setTo] = useState('')
  const [amountText, setAmountText] = useState('')
  const { state, run, recheck, reset } = useTx()
  const { data: gasPrice } = useGasPrice()

  const amount = parseUsdcInput(amountText)
  const recipient = isAddress(to) ? (to as Address) : undefined
  const fee = gasPrice === undefined ? undefined : nativeToUsdc(gasPrice * TRANSFER_GAS)
  const total = amount !== undefined && fee !== undefined ? amount + fee : undefined

  const problem = useMemo(() => {
    if (to && !recipient) return 'Địa chỉ nhận không hợp lệ.'
    if (recipient && recipient.toLowerCase() === address.toLowerCase()) return 'Không thể gửi cho chính ví này.'
    if (recipient && (recipient.toLowerCase() === USDC_ADDRESS.toLowerCase() || /^0x0{40}$/i.test(recipient))) return 'Không gửi USDC tới địa chỉ hợp đồng USDC hoặc địa chỉ 0.'
    if (total !== undefined && balance !== undefined && total > balance) return 'Số dư không đủ cho số tiền và phí mạng.'
    return undefined
  }, [address, balance, recipient, to, total])

  const busy = state.phase === 'signing' || state.phase === 'confirming' || state.phase === 'unknown'
  const ready = Boolean(recipient && amount !== undefined && fee !== undefined && !problem)

  const send = async () => {
    if (!recipient || amount === undefined) return
    const hash = await run([{ to: USDC_ADDRESS, data: encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [recipient, amount] }) }])
    if (hash) {
      setTo('')
      setAmountText('')
    }
  }

  return (
    <section className="card space-y-4 p-6">
      <h2 className="label !text-ink">Gửi USDC</h2>
      <div className="space-y-1.5">
        <label className="label" htmlFor="send-to">Địa chỉ nhận ({CHAIN_NAME})</label>
        <input id="send-to" className="field mono text-sm" placeholder="0x..." value={to} disabled={busy} onChange={(e) => setTo(e.target.value.trim())} autoComplete="off" spellCheck={false} />
      </div>
      <div className="space-y-1.5">
        <label className="label" htmlFor="send-amount">Số USDC</label>
        <div className="flex gap-2">
          <input
            id="send-amount"
            className="field tabular-nums"
            inputMode="decimal"
            placeholder="0.00"
            value={amountText}
            disabled={busy}
            onChange={(e) => {
              const v = e.target.value.replace(/[^0-9.]/g, '')
              if (/^\d*\.?\d*$/.test(v)) setAmountText(v)
            }}
          />
          <button
            className="btn-ghost"
            disabled={busy || balance === undefined || fee === undefined || balance <= fee}
            onClick={() => balance !== undefined && fee !== undefined && setAmountText(formatUsdcExact(balance - fee))}
          >
            Tối đa
          </button>
        </div>
      </div>
      {amount !== undefined && (
        <dl className="space-y-1.5 text-sm tabular-nums">
          <div className="flex justify-between"><dt style={{ color: 'var(--muted)' }}>Số tiền gửi</dt><dd>{formatUsdcExact(amount)} USDC</dd></div>
          <div className="flex justify-between"><dt style={{ color: 'var(--muted)' }}>Phí mạng tối đa (ước tính)</dt><dd>{fee === undefined ? '...' : `${formatUsdc(fee, 6)} USDC`}</dd></div>
          <div className="flex justify-between font-bold"><dt>Tổng chi tối đa</dt><dd>{total === undefined ? '...' : `${formatUsdc(total, 6)} USDC`}</dd></div>
        </dl>
      )}
      {problem && <p className="text-sm" style={{ color: 'var(--danger)' }}>{problem}</p>}
      <button className="btn-primary w-full" disabled={!ready || busy} onClick={() => void send()}>
        {busy && <Loader2 className="size-4 animate-spin" />}
        {busy ? 'Đang xử lý...' : 'Xác nhận gửi'}
      </button>
      <TxStatus state={state} onRecheck={() => void recheck()} />
      {(state.phase === 'success' || state.phase === 'error') && <button className="text-xs font-semibold underline" onClick={reset}>Đóng thông báo</button>}
    </section>
  )
}

function History({ address }: { address: Address }) {
  const { data, isLoading, isError } = useUsdcHistory(address)
  return (
    <section className="card space-y-3 p-6">
      <h2 className="label !text-ink">Lịch sử gần đây</h2>
      {isLoading && <Skeleton className="h-28" />}
      {isError && <p className="text-sm" style={{ color: 'var(--muted)' }}>Không tải được lịch sử lúc này. Thử lại sau.</p>}
      {data && data.items.length === 0 && <p className="text-sm" style={{ color: 'var(--muted)' }}>Chưa có giao dịch USDC trong {data.window.toString()} block gần nhất.</p>}
      <ul className="divide-y" style={{ borderColor: 'var(--border)' }}>
        {data?.items.slice(0, 20).map((t) => (
          <li key={`${t.hash}-${t.logIndex}`} className="flex items-center justify-between gap-3 py-3 text-sm">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-xl" style={{ background: 'var(--surface-muted)', color: t.direction === 'in' ? 'var(--success)' : 'var(--ink-2)' }}>
                {t.direction === 'in' ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}
              </span>
              <div>
                <div className="font-semibold">{t.direction === 'in' ? 'Nhận từ' : 'Gửi tới'} <span className="mono text-xs">{shortAddress(t.counterparty)}</span></div>
                <TxLink hash={t.hash} />
              </div>
            </div>
            <div className="font-semibold tabular-nums" style={{ color: t.direction === 'in' ? 'var(--success)' : 'var(--ink)' }}>
              {t.direction === 'in' ? '+' : '-'}{formatUsdc(t.value, 4)}
            </div>
          </li>
        ))}
      </ul>
      {data && <p className="text-xs" style={{ color: 'var(--subtle)' }}>Hiển thị giao dịch USDC trong {data.window.toString()} block gần nhất, không phải toàn bộ lịch sử.</p>}
    </section>
  )
}
