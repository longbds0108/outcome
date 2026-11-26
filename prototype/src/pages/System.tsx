import { CATEGORIES, MARKETS } from '../data'
import { GoogleMark, ICON_NAMES, Icon, Logo } from '../icons'
import { MarketCard, PoolMeter, StatusPill } from '../ui'

const COLORS: { name: string; hex: string; role: string; ink?: string }[] = [
  { name: 'Harbor 900', hex: '#061219', role: 'App background', ink: '#f2eee3' },
  { name: 'Harbor 800', hex: '#0a1b25', role: 'Card surface', ink: '#f2eee3' },
  { name: 'Harbor 700', hex: '#0f2633', role: 'Raised, lead card', ink: '#f2eee3' },
  { name: 'Harbor 600', hex: '#153245', role: 'Hover, selected', ink: '#f2eee3' },
  { name: 'Ivory', hex: '#f2eee3', role: 'Primary text, 15:1', ink: '#061219' },
  { name: 'Ivory 2', hex: '#bccace', role: 'Body text, 10:1', ink: '#061219' },
  { name: 'Mist', hex: '#8ca4ad', role: 'Secondary text, 7:1', ink: '#061219' },
  { name: 'Cyan', hex: '#29d3ee', role: 'The one action colour', ink: '#031a22' },
  { name: 'Mint', hex: '#4fe3a8', role: 'YES, always with label', ink: '#04231a' },
  { name: 'Coral', hex: '#ff6f61', role: 'NO, always with label', ink: '#2b0a07' },
  { name: 'Amber', hex: '#f2c14e', role: 'Awaiting result, demo tag', ink: '#2b1d00' },
  { name: 'Line', hex: '#264a5e', role: 'Borders, dividers', ink: '#f2eee3' },
]

const demo = (id: string) => MARKETS.find((m) => m.id === id)!

export default function System() {
  const noop = () => undefined
  return (
    <div className="oc-stack oc-stack--lg">
      <div>
        <div className="oc-eyebrow" style={{ marginBottom: 8 }}>Design system · handoff</div>
        <h1 className="oc-display oc-h1" style={{ margin: 0 }}>Outcome kit</h1>
        <p className="oc-muted" style={{ maxWidth: 620 }}>Tokens, type, icons and components used by every screen in this prototype. All market data is demo data.</p>
      </div>

      <section className="oc-stack"><h2 className="oc-display oc-h2" style={{ margin: 0 }}>Brand</h2>
        <div className="oc-spec-grid oc-spec-grid--2">
          <div className="oc-label-block"><div className="oc-logo"><Logo size={36} />Outcome</div><div className="oc-note">Mark: a ring split into mint, ivory and coral arcs around a cyan core. Mint and coral are the two sides of every market, cyan is the action. Minimum size 20px. Keep clear space equal to the core diameter.</div></div>
          <div className="oc-label-block"><div className="oc-row"><Logo size={20} /><Logo size={28} /><Logo size={44} /></div><div className="oc-note">Name is always set as "Outcome" in Bricolage Grotesque Bold, tracking -0.03em.</div></div>
        </div>
      </section>

      <section className="oc-stack"><h2 className="oc-display oc-h2" style={{ margin: 0 }}>Colour</h2>
        <div className="oc-swatches">
          {COLORS.map((c) => (
            <div key={c.hex} className="oc-sw"><i style={{ background: c.hex }} /><div><b>{c.name}</b><code>{c.hex}</code><span className="oc-muted">{c.role}</span></div></div>
          ))}
        </div>
        <div className="oc-note">Rules: one cyan action per view. Mint and coral mean YES and NO only, and always carry the words YES or NO. Never use them for generic success or error without text.</div>
      </section>

      <section className="oc-stack"><h2 className="oc-display oc-h2" style={{ margin: 0 }}>Type</h2>
        <div className="oc-spec-grid oc-spec-grid--2">
          <div className="oc-label-block"><div className="oc-eyebrow">Display · Bricolage Grotesque</div><div className="oc-display" style={{ fontSize: 44 }}>Call the outcome</div><div className="oc-display" style={{ fontSize: 24, fontWeight: 600 }}>Will BTC close above $120,000?</div><div className="oc-note">700 for headlines, 600 for questions. Tracking -0.025em. Scale 52 / 32 / 24 / 18 desktop, 34 / 24 / 18 mobile.</div></div>
          <div className="oc-label-block"><div className="oc-eyebrow">Body · Instrument Sans</div><div style={{ fontSize: 16, lineHeight: '24px' }}>Winners split the pool in proportion to what they put in. Rules and sources are published before orders open.</div><div className="oc-small oc-muted">Small 14/20 for notes and metadata. Never below 12px.</div></div>
          <div className="oc-label-block"><div className="oc-eyebrow">Data · Geist Mono</div><div className="oc-data" style={{ fontSize: 34 }}>10,600.00 <span className="oc-muted" style={{ fontSize: 18 }}>USDC</span></div><div className="oc-note">All amounts, countdowns, addresses and percentages use tabular figures.</div></div>
          <div className="oc-label-block"><div className="oc-eyebrow">Label · Geist Mono caps</div><div className="oc-eyebrow" style={{ fontSize: 14 }}>Pool split by USDC</div><div className="oc-note">12px, +0.08em, uppercase, used for eyebrows, tags and status.</div></div>
        </div>
      </section>

      <section className="oc-stack"><h2 className="oc-display oc-h2" style={{ margin: 0 }}>Icons</h2>
        <div className="oc-icon-grid">{ICON_NAMES.map((n) => <div key={n}><Icon name={n} size={24} />{n}</div>)}<div><GoogleMark size={24} />google</div></div>
        <div className="oc-note">24px grid, 1.75px stroke, round caps, one open gap per glyph. Topic icons: {CATEGORIES.map((c) => c.label).join(', ')}.</div>
      </section>

      <section className="oc-stack"><h2 className="oc-display oc-h2" style={{ margin: 0 }}>Pool meter</h2>
        <div className="oc-spec-grid oc-spec-grid--2">
          {[[6420, 4180], [3150, 5870], [95, 5], [800, 0], [0, 0]].map(([y, n]) => (
            <div key={`${y}-${n}`} className="oc-label-block"><PoolMeter yes={y} no={n} /></div>
          ))}
        </div>
        <div className="oc-note">24 ticks. Mint fills from the left, coral from the right. A side with any USDC keeps at least one tick. The caption states the bar is the share of USDC, not a probability.</div>
      </section>

      <section className="oc-stack"><h2 className="oc-display oc-h2" style={{ margin: 0 }}>Market card · states</h2>
        <div className="oc-feed">
          {['cpi-nov', 'eth-4k', 'cpi-oct', 'eth-nov', 'cup-semi', 'launch-slip'].map((id) => <MarketCard key={id} m={demo(id)} onOpen={noop} onQuick={noop} />)}
        </div>
        <div className="oc-row">{(['cpi-nov', 'cpi-oct', 'cup-semi', 'rate-hold', 'launch-slip'] as const).map((id) => <StatusPill key={id} m={demo(id)} />)}</div>
      </section>

      <section className="oc-stack"><h2 className="oc-display oc-h2" style={{ margin: 0 }}>Buttons and fields</h2>
        <div className="oc-label-block">
          <div className="oc-row"><button className="oc-btn oc-btn--primary">Review order</button><button className="oc-btn oc-btn--ghost">Deposit</button><button className="oc-btn oc-btn--yes"><Icon name="yes" size={18} />Buy YES</button><button className="oc-btn oc-btn--no"><Icon name="no" size={18} />Buy NO</button><button className="oc-btn oc-btn--primary" disabled>Disabled</button></div>
          <div className="oc-row"><span className="oc-status oc-status--open">Open</span><span className="oc-status oc-status--wait">Awaiting result</span><span className="oc-status oc-status--yes">Resolved YES</span><span className="oc-status oc-status--no">Resolved NO</span><span className="oc-status oc-status--void">Cancelled</span><span className="oc-demo">Demo data</span></div>
          <div className="oc-amount"><input placeholder="0.00" aria-label="Sample amount" /><b>USDC</b></div>
        </div>
        <div className="oc-note">Controls are 48px high (56px for the main action), 44px minimum touch target. Focus ring is a 2px cyan outline.</div>
      </section>

      <section className="oc-stack"><h2 className="oc-display oc-h2" style={{ margin: 0 }}>Connect box · transaction states</h2>
        <div className="oc-spec-grid oc-spec-grid--2">
          <div className="oc-label-block">
            <button className="oc-option"><span className="oc-option__ic"><Icon name="evm" size={22} /></span><span><b>Connect EVM wallet</b><small>MetaMask, Coinbase Wallet, WalletConnect</small></span></button>
            <button className="oc-option"><span className="oc-option__ic" style={{ background: '#fff' }}><GoogleMark /></span><span><b>Continue with Google</b><small>An in-app wallet protected by a passkey.</small></span></button>
          </div>
          <div className="oc-label-block">
            <div className="oc-alert oc-alert--info"><Icon name="info" size={18} />Your order is saved and continues after you connect.</div>
            <div className="oc-alert oc-alert--warn"><Icon name="warn" size={18} />Awaiting confirmation. Do not retry yet.</div>
            <div className="oc-alert oc-alert--err"><Icon name="warn" size={18} />Transaction failed. No USDC was spent.</div>
            <dl className="oc-rows"><div><dt>USDC joining the pool</dt><dd>25.00</dd></div><div><dt>Network fee (est.)</dt><dd>0.01</dd></div><div className="total"><dt>Total spend</dt><dd>25.01 USDC</dd></div></dl>
          </div>
        </div>
        <div className="oc-note">Transaction sequence: Review order, Signature, Confirmation on Arc, then Success, Failed or Cancelled. Failed and Cancelled keep the user's pick and amount.</div>
      </section>
    </div>
  )
}
