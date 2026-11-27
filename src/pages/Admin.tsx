import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useConnect } from '@/components/ConnectModal'
import CreateMarket from '@/components/admin/CreateMarket'
import MarketActions from '@/components/admin/MarketActions'
import { EmptyState, NotDeployed, PageHead, Skeleton, TxLink } from '@/components/ui'
import { useIsAdmin, useIsPendingOwner } from '@/hooks/useIsAdmin'
import { useTx } from '@/hooks/useTx'
import { Icon } from '@/components/icons'
import { TxStatus } from '@/components/ui'
import { factoryAbi } from '@/contracts/abi'
import { encodeFunctionData } from 'viem'
import { useMarkets } from '@/hooks/useMarkets'
import { useAdminLog, type AdminEvent } from '@/hooks/useAdminLog'
import { useActiveWallet } from '@/wallet/ActiveWallet'
import { formatCloseTime, shortAddress } from '@/lib/format'
import { FACTORY_ADDRESS, FACTORY_DEPLOY_BLOCK } from '@/config/network'

const KIND_LABEL: Record<AdminEvent['kind'], string> = {
  created: 'Market created',
  proposed: 'Result proposed',
  finalized: 'Result confirmed',
  cancelled: 'Market cancelled',
}

type Tab = 'create' | 'actions' | 'log'

export default function Admin() {
  const wallet = useActiveWallet()
  const { open: connect } = useConnect()
  const isOwner = useIsAdmin()
  const { data: markets, isLoading } = useMarkets()
  const { data: log, isLoading: loadingLog, isError: logError } = useAdminLog(markets?.map((m) => m.address))
  const [tab, setTab] = useState<Tab>('create')

  if (!FACTORY_ADDRESS) return <div className="oc-stack oc-stack--lg"><PageHead title="Admin" /><NotDeployed /></div>
  if (!wallet.address) {
    return (
      <div className="oc-stack oc-stack--lg">
        <PageHead title="Admin" />
        <EmptyState icon="passkey" title="Connect an operator wallet" action={<button className="oc-btn oc-btn--primary" onClick={connect}>Get started</button>}>
          Creating markets and proposing, confirming or cancelling results each need the matching role.
        </EmptyState>
      </div>
    )
  }

  return (
    <div className="oc-stack oc-stack--lg">
      <PageHead title="Admin">Create markets, propose and confirm results, or cancel, with the roles this wallet holds. The contracts check every permission and time again.</PageHead>
      <AcceptOwnership />
      <div className="oc-tabs" role="tablist" aria-label="Admin sections">
        <button role="tab" aria-selected={tab === 'create'} onClick={() => setTab('create')}>Create market</button>
        <button role="tab" aria-selected={tab === 'actions'} onClick={() => setTab('actions')}>Resolve<em>{markets?.length ?? '–'}</em></button>
        <button role="tab" aria-selected={tab === 'log'} onClick={() => setTab('log')}>History</button>
      </div>

      {tab === 'create' && (
        <div style={{ maxWidth: 760 }}>
          {isOwner ? <CreateMarket /> : (
            <EmptyState icon="warn" title="This wallet cannot create markets">
              Only the factory owner creates markets. You can still propose, confirm or cancel on markets where this wallet holds that role.
            </EmptyState>
          )}
        </div>
      )}

      {tab === 'actions' && (
        <>
          {isLoading && <Skeleton height={180} />}
          {markets?.length === 0 && <EmptyState icon="markets" title="No markets yet">Create the first one in Create market.</EmptyState>}
          <div className="oc-grid-2" style={{ alignItems: 'start' }}>{markets?.map((m) => <MarketActions key={m.address} m={m} />)}</div>
        </>
      )}

      {tab === 'log' && (
        <section className="oc-label-block">
          <div className="oc-sec-head"><div><h2 className="oc-h3">History</h2><p>Every create, propose, confirm and cancel on chain: who did it, when, and the transaction.</p></div></div>
          {loadingLog && <Skeleton height={120} />}
          {logError && <p className="oc-small oc-muted" style={{ margin: 0 }}>The log could not be loaded. Try again later.</p>}
          {log && log.events.length === 0 && <p className="oc-small oc-muted" style={{ margin: 0 }}>No actions in the scanned range.</p>}
          {log && log.events.length > 0 && (
            <ul className="oc-hist">
              {log.events.map((e) => (
                <li key={`${e.hash}-${e.logIndex}`} style={{ gridTemplateColumns: 'minmax(0, 1fr) auto' }}>
                  <span style={{ minWidth: 0 }}>
                    <b style={{ fontWeight: 600 }}>{KIND_LABEL[e.kind]}</b>
                    <small style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={e.detail}>{e.detail}</small>
                    <small>
                      By <span className="oc-mono">{shortAddress(e.actor)}</span> · <Link className="oc-link oc-link--quiet" to={`/markets/${e.market}`}>Market {shortAddress(e.market)}</Link>
                      {' · '}{e.timestamp ? formatCloseTime(e.timestamp) : `Block ${e.block.toString()}`}
                    </small>
                  </span>
                  <TxLink hash={e.hash} label="Transaction" />
                </li>
              ))}
            </ul>
          )}
          {log && !log.complete && <p className="oc-note" style={{ margin: 0 }}>Scanned back to block {log.scannedFrom.toString()} (head {log.head.toString()}). Older actions are not shown.</p>}
          {!FACTORY_DEPLOY_BLOCK && <p className="oc-note" style={{ margin: 0 }}>VITE_FACTORY_DEPLOY_BLOCK is not set, so only recent activity is shown.</p>}
        </section>
      )}
    </div>
  )
}

/** Shown to the wallet the factory owner nominated (Ownable2Step): it becomes owner only after it accepts. */
function AcceptOwnership() {
  const pending = useIsPendingOwner()
  const { state, run, recheck, reset } = useTx()
  if (!pending && state.phase !== 'success') return null
  const busy = state.phase === 'signing' || state.phase === 'confirming'
  return (
    <section className="oc-alert oc-alert--info" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
      <Icon name="passkey" size={18} />
      <span style={{ flex: 1, minWidth: 220 }}>
        {state.phase === 'success' ? 'You now own the market factory and can create markets.' : 'This wallet has been offered ownership of the market factory. Accept to start creating markets.'}
      </span>
      {state.phase !== 'success' && (
        <button className="oc-btn oc-btn--primary oc-btn--sm" disabled={busy} onClick={() => FACTORY_ADDRESS && void run([{ to: FACTORY_ADDRESS, data: encodeFunctionData({ abi: factoryAbi, functionName: 'acceptOwnership' }) }])}>
          {busy && <Icon name="spinner" size={16} className="oc-spin" />}Accept ownership
        </button>
      )}
      <div style={{ flexBasis: '100%' }}><TxStatus state={state} onRecheck={() => void recheck()} onDismiss={reset} /></div>
    </section>
  )
}
