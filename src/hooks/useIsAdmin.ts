import { useReadContract } from 'wagmi'
import { factoryAbi } from '@/contracts/abi'
import { CHAIN_ID, FACTORY_ADDRESS } from '@/config/network'
import { useActiveWallet } from '@/wallet/ActiveWallet'
import { useMarkets } from '@/hooks/useMarkets'

/** True when the active wallet owns the market factory. The contract enforces this again on every call. */
export function useIsAdmin(): boolean {
  const { address } = useActiveWallet()
  const { data: owner } = useReadContract({
    address: FACTORY_ADDRESS,
    abi: factoryAbi,
    functionName: 'owner',
    chainId: CHAIN_ID,
    query: { enabled: Boolean(FACTORY_ADDRESS) },
  })
  return Boolean(address && owner && owner.toLowerCase() === address.toLowerCase())
}

/** True when the wallet owns the factory or holds a resolver, finalizer or admin role on any market. Used to show the Admin page. */
export function useIsOperator(): boolean {
  const owner = useIsAdmin()
  const pending = useIsPendingOwner()
  const { address } = useActiveWallet()
  const { data: markets } = useMarkets()
  const me = address?.toLowerCase()
  return owner || pending || Boolean(me && markets?.some((m) => [m.resolver, m.finalizer, m.admin].some((a) => a.toLowerCase() === me)))
}

/** True when the factory owner has offered ownership to this wallet (Ownable2Step) and it has not accepted yet. */
export function useIsPendingOwner(): boolean {
  const { address } = useActiveWallet()
  const { data: pending } = useReadContract({
    address: FACTORY_ADDRESS,
    abi: factoryAbi,
    functionName: 'pendingOwner',
    chainId: CHAIN_ID,
    query: { enabled: Boolean(FACTORY_ADDRESS && address) },
  })
  return Boolean(address && pending && pending.toLowerCase() === address.toLowerCase())
}
