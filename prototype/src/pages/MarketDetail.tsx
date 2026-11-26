import { useState } from 'react'
import OrderPanel from '../OrderPanel'
import { dateTime, inH, poolOf, usd, usd2 } from '../data'
import { Icon } from '../icons'
import { useStore } from '../store'
import { Countdown, DemoTag, Overlay, PoolMeter, StatusPill, catOf } from '../ui'

export default function MarketDetail() {
  const s = useStore()
  const m = s.markets.find((x) => x.id === s.marketId)!
  const [sheet, setSheet] = useState(false)
  const c = catOf(m.category)
  const mine = s.positions[m.id]
  const open = m.status === 'open'
  const cta = open ? (s.draft.side && Number(s.draft.amount) > 0 && s.draft.marketId === m.id ? 'Continue order' : 'Place order') : m.status === 'wait' ? 'Awaiting result' : 'View result'

  const steps = [
    { t: 'Orders open', d: 'Anyone can join the pool', done: true },
    { t: 'Orders close', d: dateTime(inH(m.closesInH)), done: m.status !== 'open', now: m.status === 'open' },
    { t: 'Result announced', d: m.status === 'wait' ? (m.announceInH !== undefined ? `Expected ${dateTime(inH(m.announceInH))}` : 'No announcement time published') : m.status === 'resolved' ? 'Published and confirmed' : 'After the source publishes', done: m.status === 'resolved', now: m.status === 'wait' },
    { t: 'Claims open', d: m.status === 'resolved' ? 'Winners can claim now' : 'Winners claim from their wallet', done: m.status === 'resolved' },
  ]

  return (
    <div className="oc-stack">
      <button className="oc-crumb" onClick={() => s.go('markets')}><Icon name="back" size={16} /> Markets</button>
      <div className="oc-detail">
        <div className="oc-stack">
          <div className="oc-row">
            <span className="oc-tag"><Icon name={c.icon} size={16} />{c.label}</span>
            <StatusPill m={m} />
            <DemoTag />
          </div>
          <h1 className="oc-display oc-h1" style={{ margin: 0, textWrap: 'balance' }}>{m.question}</h1>

          <div className="oc-facts">
            <div><span className="oc-eyebrow">{open ? 'Orders close in' : 'Orders closed'}</span><b>{open ? <Countdown ts={inH(m.closesInH)} /> : dateTime(inH(m.closesInH)).split(',')[0]}</b></div>
            <div><span className="oc-eyebrow">Pool</span><b>{usd(poolOf(m), 0)} USDC</b></div>
            <div><span className="oc-eyebrow">Min order</span><b>{m.minOrder} USDC</b></div>
          </div>

          <div className="oc-label-block">
            <div className="oc-eyebrow">Pool split by USDC</div>
            {poolOf(m) > 0 ? <PoolMeter yes={m.yes} no={m.no} large caption={false} /> : <div className="oc-small oc-muted">No USDC in the pool yet.</div>}
            <div className="oc-note">YES {usd(m.yes, 0)} USDC · NO {usd(m.no, 0)} USDC. This is the share of money on each side, not a forecast. It moves as people order until the market closes.</div>
          </div>

          {mine && (
            <div className="oc-label-block">
              <div className="oc-eyebrow">Your position (demo)</div>
              <div className="oc-row">{mine.yes > 0 && <span className="oc-status oc-status--yes">YES {usd2(mine.yes)} USDC</span>}{mine.no > 0 && <span className="oc-status oc-status--no">NO {usd2(mine.no)} USDC</span>}</div>
            </div>
          )}

          <section className="oc-stack">
            <h2 className="oc-display oc-h3" style={{ margin: 0 }}>Rules</h2>
            <div className="oc-prose">{m.rules.map((r, i) => <p key={i}>{r}</p>)}</div>
          </section>

          <section className="oc-stack">
            <h2 className="oc-display oc-h3" style={{ margin: 0 }}>Resolution source</h2>
            <div className="oc-label-block">
              <div className="oc-row"><Icon name="receipt" size={20} style={{ color: 'var(--oc-cyan)' }} /><b>{m.source.label}</b></div>
              <div className="oc-note">{m.source.note}</div>
              <div className="oc-note">A result is proposed with evidence, then confirmed by a separate reviewer after a waiting period. If the source cannot settle it, the market is cancelled and stakes are refunded.</div>
            </div>
          </section>

          <section className="oc-stack">
            <h2 className="oc-display oc-h3" style={{ margin: 0 }}>Timeline</h2>
            <ol className="oc-timeline">
              {steps.map((st) => (
                <li key={st.t} className={st.done ? 'done' : st.now ? 'now' : ''}><b>{st.t}</b><span>{st.d}</span></li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="oc-detail__aside">
          <div className="oc-surface oc-pad"><OrderPanel m={m} /></div>
        </aside>
      </div>

      <div className="oc-mobile-cta">
        <button className="oc-btn oc-btn--primary oc-btn--lg oc-btn--block" disabled={m.status === 'wait'} onClick={() => setSheet(true)}>{cta}</button>
      </div>
      {sheet && (
        <Overlay kind="modal" title={open ? 'Place order' : 'Market status'} onClose={() => setSheet(false)}>
          <OrderPanel m={m} onDone={() => setSheet(false)} />
        </Overlay>
      )}
    </div>
  )
}
