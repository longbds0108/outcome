import { useReadContract } from 'wagmi'
import { factoryAbi } from '@/contracts/abi'
import { CHAIN_ID, FACTORY_ADDRESS } from '@/config/network'
import { useActiveWallet } from '@/wallet/ActiveWallet'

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
