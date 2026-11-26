import { useMemo, useState } from 'react'
import { encodeFunctionData, isAddress, type Address } from 'viem'
import { Loader2 } from 'lucide-react'
import { TxStatus } from '@/components/ui'
import { factoryAbi } from '@/contracts/abi'
import { FACTORY_ADDRESS } from '@/config/network'
import { formatDuration, parseUsdcInput } from '@/lib/format'
import { useNow } from '@/hooks/useNow'
import { useTx } from '@/hooks/useTx'
import { useActiveWallet } from '@/wallet/ActiveWallet'

const MIN_WINDOW = 60
const MAX_WINDOW = 30 * 86400

const CPI_TEMPLATE = {
  question: 'CPI toàn phần của Mỹ trong kỳ [tháng/năm] có tăng từ 0,3% trở lên so với tháng trước không?',
  rules:
    'Kỳ báo cáo: [tháng/năm].\nChỉ số: CPI-U toàn phần (All items), điều chỉnh theo mùa, thay đổi phần trăm so với tháng trước.\nNguồn: bản công bố CPI của Cục Thống kê Lao động Mỹ (BLS).\nSố liệu dùng: giá trị trong bản công bố đầu tiên, không tính các lần hiệu chỉnh sau.\nYes nếu thay đổi từ 0,3% trở lên (đúng 0,3% là Yes). Ngược lại là No.\nHủy nếu đến hạn chốt mà nguồn không đủ để xác định kết quả theo quy tắc trên.',
  source: 'https://www.bls.gov/news.release/cpi.nr0.htm',
}

const toUnix = (local: string) => (local ? Math.floor(new Date(local).getTime() / 1000) : NaN)

export default function CreateMarket() {
  const wallet = useActiveWallet()
  const now = useNow()
  const { state, run, recheck, reset } = useTx()
  const [question, setQuestion] = useState('')
  const [rules, setRules] = useState('')
  const [source, setSource] = useState('')
  const [close, setClose] = useState('')
  const [deadline, setDeadline] = useState('')
  const [windowMin, setWindowMin] = useState('60')
  const [minStake, setMinStake] = useState('1')
  const [admin, setAdmin] = useState('')
  const [resolver, setResolver] = useState('')
  const [finalizer, setFinalizer] = useState('')

  const adminAddr = admin || wallet.address || ''
  const closeTs = toUnix(close)
  const deadlineTs = toUnix(deadline)
  const windowSec = Math.round(Number(windowMin) * 60)
  const stake = parseUsdcInput(minStake)

  const error = useMemo(() => {
    if (!question.trim()) return 'Nhập câu hỏi.'
    if (!rules.trim()) return 'Nhập quy tắc và cách xác định kết quả.'
    if (!Number.isFinite(closeTs) || closeTs <= now) return 'Giờ đóng lệnh phải ở tương lai.'
    if (!Number.isFinite(windowSec) || windowSec < MIN_WINDOW || windowSec > MAX_WINDOW) return 'Thời gian chờ phải từ 1 phút đến 30 ngày.'
    if (!Number.isFinite(deadlineTs) || deadlineTs <= closeTs + 2 * windowSec) return `Hạn chốt phải sau giờ đóng lệnh hơn 2 lần thời gian chờ (${formatDuration(2 * windowSec)}).`
    if (stake === undefined) return 'Mức đặt tối thiểu phải lớn hơn 0.'
    if (!isAddress(adminAddr) || !isAddress(resolver) || !isAddress(finalizer)) return 'Nhập đủ địa chỉ admin, resolver và người chốt.'
    if (resolver.toLowerCase() === finalizer.toLowerCase()) return 'Resolver và người chốt phải là hai địa chỉ khác nhau.'
    return undefined
  }, [adminAddr, closeTs, deadlineTs, finalizer, now, question, resolver, rules, stake, windowSec])

  const busy = state.phase === 'signing' || state.phase === 'confirming' || state.phase === 'unknown'

  const submit = async () => {
    if (!FACTORY_ADDRESS || error || stake === undefined) return
    const data = encodeFunctionData({
      abi: factoryAbi,
      functionName: 'createMarket',
      args: [
        {
          question: question.trim(),
          rules: rules.trim(),
          source: source.trim(),
          closeTime: BigInt(closeTs),
          resolveDeadline: BigInt(deadlineTs),
          challengeWindow: BigInt(windowSec),
          minStake: stake,
          admin: adminAddr as Address,
          resolver: resolver as Address,
          finalizer: finalizer as Address,
        },
      ],
    })
    await run([{ to: FACTORY_ADDRESS, data }])
  }

  return (
    <section className="card space-y-4 p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="display text-xl font-bold">Tạo thị trường</h2>
        <button className="btn-ghost btn-sm" onClick={() => { setQuestion(CPI_TEMPLATE.question); setRules(CPI_TEMPLATE.rules); setSource(CPI_TEMPLATE.source) }}>
          Dùng mẫu CPI Mỹ
        </button>
      </div>
      <Field label="Câu hỏi Yes/No"><input className="field" value={question} onChange={(e) => setQuestion(e.target.value)} /></Field>
      <Field label="Quy tắc, kỳ báo cáo, cách xử lý hủy"><textarea className="field min-h-36" value={rules} onChange={(e) => setRules(e.target.value)} /></Field>
      <Field label="Nguồn công bố (URL)"><input className="field" value={source} onChange={(e) => setSource(e.target.value)} placeholder="https://" /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Giờ đóng lệnh"><input type="datetime-local" className="field" value={close} onChange={(e) => setClose(e.target.value)} /></Field>
        <Field label="Hạn chốt kết quả"><input type="datetime-local" className="field" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></Field>
        <Field label="Thời gian chờ (phút)"><input className="field" inputMode="numeric" value={windowMin} onChange={(e) => setWindowMin(e.target.value.replace(/[^0-9.]/g, ''))} /></Field>
        <Field label="Đặt tối thiểu (USDC)"><input className="field" inputMode="decimal" value={minStake} onChange={(e) => setMinStake(e.target.value.replace(/[^0-9.]/g, ''))} /></Field>
      </div>
      <Field label="Admin (được quyền hủy)"><input className="field mono text-sm" value={admin} placeholder={wallet.address ?? '0x...'} onChange={(e) => setAdmin(e.target.value.trim())} /></Field>
      <Field label="Resolver (đề xuất kết quả)"><input className="field mono text-sm" value={resolver} placeholder="0x..." onChange={(e) => setResolver(e.target.value.trim())} /></Field>
      <Field label="Người chốt độc lập (xác nhận kết quả)"><input className="field mono text-sm" value={finalizer} placeholder="0x..." onChange={(e) => setFinalizer(e.target.value.trim())} /></Field>
      <p className="text-xs" style={{ color: 'var(--subtle)' }}>
        Điều kiện và mốc thời gian được khóa khi tạo, không sửa được sau đó. Phí nền tảng bằng 0.
      </p>
      {error && (question || rules || close) && <p className="text-sm" style={{ color: 'var(--danger)' }}>{error}</p>}
      <button className="btn-primary w-full !min-h-[3.25rem]" disabled={Boolean(error) || busy || !FACTORY_ADDRESS} onClick={() => void submit()}>
        {busy && <Loader2 className="size-4 animate-spin" />} Tạo thị trường
      </button>
      <TxStatus state={state} onRecheck={() => void recheck()} />
      {(state.phase === 'success' || state.phase === 'error') && <button className="text-xs font-semibold underline" onClick={reset}>Đóng thông báo</button>}
    </section>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="label">{label}</span>
      {children}
    </label>
  )
}
