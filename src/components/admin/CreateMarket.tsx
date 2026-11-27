import { useMemo, useState, type ReactNode } from 'react'
import { encodeFunctionData, isAddress, type Address } from 'viem'
import { Icon } from '@/components/icons'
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
  question: 'Will US headline CPI for [month year] rise 0.3% or more month over month?',
  rules:
    'Reference period: [month year].\nIndex: CPI-U all items, seasonally adjusted, percent change from the previous month.\nSource: the US Bureau of Labor Statistics (BLS) CPI news release.\nFigure used: the value in the first official release. Later revisions are ignored.\nResolves YES if the change is 0.3% or higher (exactly 0.3% counts as YES). Otherwise NO.\nCancelled if the source does not publish enough to settle these rules by the result deadline.',
  source: 'https://www.bls.gov/news.release/cpi.nr0.htm',
}

/** The viewer's time zone, e.g. "GMT+7". Datetime inputs are in local time. */
const zone = new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value ?? 'local time'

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
    if (!question.trim()) return 'Enter the question.'
    if (!rules.trim()) return 'Enter the rules and how the result is decided.'
    if (!Number.isFinite(closeTs) || closeTs <= now) return 'The close time must be in the future.'
    if (!Number.isFinite(windowSec) || windowSec < MIN_WINDOW || windowSec > MAX_WINDOW) return 'The review window must be between 1 minute and 30 days.'
    if (!Number.isFinite(deadlineTs) || deadlineTs <= closeTs + 2 * windowSec) return `The result deadline must be more than two review windows (${formatDuration(2 * windowSec)}) after the close.`
    if (stake === undefined) return 'The minimum order must be above 0.'
    if (!isAddress(adminAddr) || !isAddress(resolver) || !isAddress(finalizer)) return 'Enter the admin, resolver and finalizer addresses.'
    if (resolver.toLowerCase() === finalizer.toLowerCase()) return 'The resolver and the finalizer must be different addresses.'
    return undefined
  }, [adminAddr, closeTs, deadlineTs, finalizer, now, question, resolver, rules, stake, windowSec])

  const busy = state.phase === 'signing' || state.phase === 'confirming' || state.phase === 'unknown'

  const submit = async () => {
    if (!FACTORY_ADDRESS || error || stake === undefined) return
    const data = encodeFunctionData({
      abi: factoryAbi,
      functionName: 'createMarket',
      args: [{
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
      }],
    })
    await run([{ to: FACTORY_ADDRESS, data }])
  }

  return (
    <section className="oc-surface oc-pad oc-stack">
      <div className="oc-between">
        <h2 className="oc-h3">Create a market</h2>
        <button className="oc-btn oc-btn--ghost oc-btn--sm" onClick={() => { setQuestion(CPI_TEMPLATE.question); setRules(CPI_TEMPLATE.rules); setSource(CPI_TEMPLATE.source) }}>Use US CPI template</button>
      </div>
      <Field label="YES / NO question"><input className="oc-input" value={question} onChange={(e) => setQuestion(e.target.value)} /></Field>
      <Field label="Rules, reference period, cancellation"><textarea className="oc-input oc-textarea" value={rules} onChange={(e) => setRules(e.target.value)} /></Field>
      <Field label="Resolution source (URL)"><input className="oc-input" value={source} onChange={(e) => setSource(e.target.value)} placeholder="https://" /></Field>
      <div className="oc-grid-2">
        <Field label={`Orders close (${zone})`}><input type="datetime-local" className="oc-input" value={close} onChange={(e) => setClose(e.target.value)} /></Field>
        <Field label={`Result deadline (${zone})`}><input type="datetime-local" className="oc-input" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></Field>
        <Field label="Review window (minutes)"><input className="oc-input oc-data" inputMode="numeric" value={windowMin} onChange={(e) => setWindowMin(e.target.value.replace(/[^0-9.]/g, ''))} /></Field>
        <Field label="Minimum order (USDC)"><input className="oc-input oc-data" inputMode="decimal" value={minStake} onChange={(e) => setMinStake(e.target.value.replace(/[^0-9.]/g, ''))} /></Field>
      </div>
      <Field label="Admin (can cancel)"><input className="oc-input oc-data" value={admin} placeholder={wallet.address ?? '0x…'} onChange={(e) => setAdmin(e.target.value.trim())} /></Field>
      <Field label="Resolver (proposes the result)"><input className="oc-input oc-data" value={resolver} placeholder="0x…" onChange={(e) => setResolver(e.target.value.trim())} /></Field>
      <Field label="Independent finalizer (confirms the result)"><input className="oc-input oc-data" value={finalizer} placeholder="0x…" onChange={(e) => setFinalizer(e.target.value.trim())} /></Field>
      <p className="oc-note">The resolver proposes YES or NO with a source after orders close. The finalizer confirms it after the review window, before the result deadline. If nothing is confirmed by then, every stake is refundable. Rules, times and roles are locked at creation. No platform fee.</p>
      {error && (question || rules || close) && <div className="oc-alert oc-alert--err"><Icon name="warn" size={18} /><span>{error}</span></div>}
      <button className="oc-btn oc-btn--primary oc-btn--lg oc-btn--block" disabled={Boolean(error) || busy || !FACTORY_ADDRESS} onClick={() => void submit()}>
        {busy && <Icon name="spinner" size={18} className="oc-spin" />} Create market
      </button>
      <TxStatus state={state} onRecheck={() => void recheck()} onDismiss={reset} />
    </section>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="oc-field"><span className="oc-label">{label}</span>{children}</label>
}
