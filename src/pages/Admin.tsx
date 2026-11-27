import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useConnect } from '@/components/ConnectModal'
import CreateMarket from '@/components/admin/CreateMarket'
import MarketActions from '@/components/admin/MarketActions'
import { EmptyState, NotDeployed, PageTitle, Skeleton, TxLink } from '@/components/ui'
import { useIsAdmin } from '@/hooks/useIsAdmin'
import { useMarkets } from '@/hooks/useMarkets'
import { useAdminLog, type AdminEvent } from '@/hooks/useAdminLog'
import { useActiveWallet } from '@/wallet/ActiveWallet'
import { formatDateTime, shortAddress } from '@/lib/format'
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

  if (!FACTORY_ADDRESS) return <div className="oc-stack"><PageTitle kicker="Console" title="Admin" /><NotDeployed /></div>
  if (!wallet.address) {
    return (
      <div className="oc-stack">
        <PageTitle kicker="Console" title="Admin" />
        <EmptyState icon="passkey" title="Connect an operator wallet" action={<button className="oc-btn oc-btn--primary" onClick={connect}>Connect</button>}>
          Creating markets and proposing, confirming or cancelling results each need the matching role.
        </EmptyState>
      </div>
    )
  }

  return (
    <div className="oc-stack">
      <PageTitle kicker="Console" title="Admin">Create markets and act on the roles this wallet holds. The contracts check every permission and time again.</PageTitle>
      <div className="oc-tabs" role="tablist" aria-label="Admin sections" style={{ width: 'fit-content' }}>
        <button role="tab" aria-selected={tab === 'create'} onClick={() => setTab('create')}>Create market</button>
        <button role="tab" aria-selected={tab === 'actions'} onClick={() => setTab('actions')}>Actions<em>{markets?.length ?? '–'}</em></button>
        <button role="tab" aria-selected={tab === 'log'} onClick={() => setTab('log')}>Log</button>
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
          <div className="oc-feed">{markets?.map((m) => <MarketActions key={m.address} m={m} />)}</div>
        </>
      )}

      {tab === 'log' && (
        <section className="oc-label-block">
          <div className="oc-eyebrow">Operator log</div>
          {loadingLog && <Skeleton height={120} />}
          {logError && <p className="oc-small oc-muted" style={{ margin: 0 }}>The log could not be loaded. Try again later.</p>}
          {log && log.events.length === 0 && <p className="oc-small oc-muted" style={{ margin: 0 }}>No actions in the scanned range.</p>}
          {log && log.events.length > 0 && (
            <ul className="oc-hist">
              {log.events.map((e) => (
                <li key={`${e.hash}-${e.logIndex}`} style={{ gridTemplateColumns: 'minmax(0, 1fr) auto' }}>
                  <span style={{ minWidth: 0 }}>
                    <b style={{ fontWeight: 600 }}>{KIND_LABEL[e.kind]}</b>
                    <small style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.detail}</small>
                    <small>
                      <span className="oc-data">{shortAddress(e.actor)}</span> · <Link className="oc-link oc-link--quiet" to={`/markets/${e.market}`}>{shortAddress(e.market)}</Link>
                      {e.timestamp && <> · {formatDateTime(e.timestamp)}</>}
                    </small>
                  </span>
                  <TxLink hash={e.hash} label="Tx" />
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
