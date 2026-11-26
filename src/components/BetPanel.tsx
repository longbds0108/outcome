import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAccount, usePublicClient, useSwitchChain } from 'wagmi'
import { encodeFunctionData, erc20Abi, zeroAddress } from 'viem'
import { Check, Loader2, Lock } from 'lucide-react'
import { ActionButton } from '@/components/ActionButton'
import ConnectSheet from '@/components/ConnectSheet'
import { TxStatus } from '@/components/ui'
import { marketAbi } from '@/contracts/abi'
import { Side, Status, type Market } from '@/contracts/types'
import { CHAIN_ID, CHAIN_NAME, USDC_ADDRESS } from '@/config/network'
import { formatUsdc, formatUsdcExact, parseUsdcInput, sharePct } from '@/lib/format'
import { useGasPrice, nativeToUsdc, useUsdcAllowance, useUsdcBalance } from '@/hooks/useUsdc'
import { useTx } from '@/hooks/useTx'
import { useNow } from '@/hooks/useNow'
import { useActiveWallet } from '@/wallet/ActiveWallet'
import type { Call } from '@/wallet/types'

// Gas budgets used only to show a conservative "max network fee" before signing.
const APPROVE_GAS = 100_000n
const PLACE_GAS = 300_000n

const CHIPS = ['5', '10', '25', '50']

export default function BetPanel({ market, plain = false }: { market: Market; plain?: boolean }) {
  const wallet = useActiveWallet()
  const { chainId } = useAccount()
  const { switchChain, isPending: switching } = useSwitchChain()
  const client = usePublicClient({ chainId: CHAIN_ID })
  const now = useNow()
  const [side, setSide] = useState<number>(Side.Yes)
  const [amountText, setAmountText] = useState('')
  const [sheet, setSheet] = useState(false)
  const { state, run, recheck, reset } = useTx()

  const amount = parseUsdcInput(amountText)
  const { data: balance } = useUsdcBalance(wallet.address)
  const { data: allowance } = useUsdcAllowance(wallet.address, market.address)
  const { data: gasPrice } = useGasPrice()

  const needsApproval = amount !== undefined && (allowance ?? 0n) < amount
  const fee = useMemo(() => {
    if (gasPrice === undefined || amount === undefined) return undefined
    const gas = PLACE_GAS + (needsApproval ? APPROVE_GAS : 0n)
    return nativeToUsdc(gasPrice * gas)
  }, [amount, gasPrice, needsApproval])

  const { data: quote } = useQuery({
    queryKey: ['quote', market.address, wallet.address, side, amount?.toString(), market.totalYes.toString(), market.totalNo.toString()],
    enabled: amount !== undefined && Boolean(client),
    queryFn: () =>
      client!.readContract({
        address: market.address,
        abi: marketAbi,
        functionName: 'quotePayout',
        args: [wallet.address ?? zeroAddress, side, amount as bigint],
      }),
  })

  const closed = market.status !== Status.Open || now >= market.closeTime
  const total = amount !== undefined && fee !== undefined ? amount + fee : undefined
  const belowMin = amount !== undefined && amount < market.minStake
  const insufficient = total !== undefined && balance !== undefined && total > balance
  const wrongChain = wallet.kind === 'evm' && chainId !== CHAIN_ID
  const busy = state.phase === 'signing' || state.phase === 'confirming' || state.phase === 'unknown'
  const pool = market.totalYes + market.totalNo
  const yesPct = sharePct(market.totalYes, pool)

  const shell = plain ? 'space-y-5' : 'card space-y-5 p-5'

  if (closed) {
    return (
      <section className={`${shell} text-center`}>
        <span className="mx-auto flex size-12 items-center justify-center border border-line bg-well"><Lock className="size-5 text-subtle" /></span>
        <h2 className="display text-2xl">Đã đóng lệnh</h2>
        <p className="text-sm text-muted">Thị trường không còn nhận vị thế mới. Theo dõi tiến độ chốt ở bên cạnh.</p>
      </section>
    )
  }

  const submit = async () => {
    if (amount === undefined) return
    const calls: Call[] = []
    if (needsApproval) {
      // Allowance is limited to exactly the amount being placed.
      calls.push({ to: USDC_ADDRESS, data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [market.address, amount] }) })
    }
    calls.push({ to: market.address, data: encodeFunctionData({ abi: marketAbi, functionName: 'place', args: [side, amount] }) })
    const hash = await run(calls)
    if (hash) setAmountText('')
  }

  let cta: { label: string; disabled?: boolean; onClick: () => void } = {
    label: `Đặt ${amount !== undefined ? formatUsdcExact(amount) : ''} USDC vào ${side === Side.Yes ? 'Yes' : 'No'}`.replace('  ', ' '),
    onClick: () => void submit(),
  }
  if (!wallet.address) cta = { label: 'Kết nối để đặt vị thế', onClick: () => setSheet(true) }
  else if (wrongChain) cta = { label: `Chuyển sang ${CHAIN_NAME}`, disabled: switching, onClick: () => switchChain({ chainId: CHAIN_ID }) }
  else if (amount === undefined) cta = { label: 'Nhập số USDC', disabled: true, onClick: () => undefined }
  else if (belowMin) cta = { label: `Tối thiểu ${formatUsdc(market.minStake, 6)} USDC`, disabled: true, onClick: () => undefined }
  else if (insufficient) cta = { label: 'Số dư không đủ', disabled: true, onClick: () => undefined }
  else if (fee === undefined) cta = { label: 'Đang tính phí...', disabled: true, onClick: () => undefined }

  return (
    <section className={shell}>
      {!plain && <h2 className="label !text-ink">Đặt vị thế</h2>}

      <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Chọn phía">
        {([[Side.Yes, 'Yes', 'yes', yesPct], [Side.No, 'No', 'no', 100 - yesPct]] as const).map(([value, label, tone, pct]) => {
          const active = side === value
          return (
            <button
              key={label}
              role="radio"
              aria-checked={active}
              disabled={busy}
              onClick={() => setSide(value)}
              className="relative flex min-h-[4.5rem] flex-col items-start justify-center border px-4 text-left transition-all duration-150 active:scale-[0.98] disabled:opacity-50"
              style={{
                borderColor: active ? `var(--${tone})` : 'var(--border)',
                background: active ? `var(--${tone}-soft)` : 'transparent',
              }}
            >
              <span className="display text-3xl" style={{ color: active ? `var(--${tone})` : 'var(--ink-2)' }}>{label}</span>
              <span className="text-xs font-medium tabular-nums text-muted">{pool === 0n ? 'Chưa có vốn' : `${pct.toFixed(0)}% của pool`}</span>
              {active && <Check className="absolute right-3 top-3 size-4" style={{ color: `var(--${tone})` }} />}
            </button>
          )
        })}
      </div>

      <div className="inner p-4">
        <label htmlFor={`amount-${plain ? 's' : 'p'}`} className="label">Số USDC</label>
        <input
          id={`amount-${plain ? 's' : 'p'}`}
          inputMode="decimal"
          value={amountText}
          disabled={busy}
          onChange={(e) => {
            const v = e.target.value.replace(/[^0-9.]/g, '')
            if (/^\d*\.?\d*$/.test(v)) setAmountText(v)
          }}
          placeholder="0.00"
          className="display mt-1 w-full bg-transparent text-5xl tabular-nums outline-none placeholder:text-white/20"
        />
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex gap-1.5">
            {CHIPS.map((c) => (
              <button key={c} className="pill min-h-9 px-3 text-xs font-semibold tabular-nums transition-colors hover:bg-white/10 disabled:opacity-40" disabled={busy} onClick={() => setAmountText(c)}>
                {c}
              </button>
            ))}
          </div>
          <button
            className="min-h-9 text-xs font-medium tabular-nums text-peer disabled:opacity-40"
            disabled={balance === undefined || busy}
            onClick={() => balance !== undefined && setAmountText(formatUsdcExact(balance))}
          >
            {balance !== undefined ? `Số dư ${formatUsdc(balance, 4)} · Tối đa` : 'Số dư chưa có'}
          </button>
        </div>
      </div>

      {amount !== undefined && (
        <div className="space-y-3">
          <dl className="space-y-2 text-sm tabular-nums">
            <Row label="Số tiền đặt" value={`${formatUsdcExact(amount)} USDC`} />
            <Row label="Phí mạng tối đa (ước tính)" value={fee === undefined ? '...' : `${formatUsdc(fee, 6)} USDC`} />
            <div className="h-px bg-line" />
            <Row label="Tổng chi tối đa" value={total === undefined ? '...' : `${formatUsdc(total, 6)} USDC`} strong />
          </dl>
          <div className="flex items-center justify-between rounded-[15px] p-3.5" style={{ background: 'var(--yes-soft)' }}>
            <span className="text-sm font-medium text-ink-2">Nhận ước tính nếu {side === Side.Yes ? 'Yes' : 'No'} thắng</span>
            <span className="display text-2xl tabular-nums text-yes">{quote === undefined ? '...' : `${formatUsdc(quote, 4)}`} <span className="text-xs font-semibold">USDC</span></span>
          </div>
          <p className="text-xs text-subtle">
            Khoản nhận thay đổi theo vốn của hai phía cho đến giờ đóng lệnh.
            {needsApproval && (wallet.batches
              ? ' Cho phép chi đúng số tiền này và đặt lệnh được gom trong một lần xác nhận.'
              : ' Ví sẽ hỏi 2 lần: cho phép chi đúng số tiền này, rồi đặt lệnh.')}
          </p>
        </div>
      )}

      <ActionButton className="flex w-full" disabled={cta.disabled || busy} onClick={cta.onClick}>
        {busy && <Loader2 className="size-4 animate-spin" />}
        {busy ? 'Đang xử lý...' : cta.label}
      </ActionButton>
      <TxStatus state={state} onRecheck={() => void recheck()} />
      {(state.phase === 'success' || state.phase === 'error') && (
        <button className="min-h-9 text-xs font-semibold underline underline-offset-2" onClick={reset}>Đóng thông báo</button>
      )}
      <ConnectSheet open={sheet} onClose={() => setSheet(false)} />
    </section>
  )
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className={strong ? 'font-bold' : 'font-medium'}>{value}</dd>
    </div>
  )
}
