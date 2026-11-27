import { useQuery } from '@tanstack/react-query'
import { usePublicClient } from 'wagmi'
import { erc20Abi, type Address } from 'viem'
import { CHAIN_ID, USDC_ADDRESS } from '@/config/network'


/** USDC balance in the 6-decimal ERC-20 view. On Arc this is the same pool that pays gas. */
export function useUsdcBalance(owner: Address | undefined) {
  const client = usePublicClient({ chainId: CHAIN_ID })
  return useQuery({
    queryKey: ['usdc-balance', owner],
    enabled: Boolean(owner && client),
    refetchInterval: 10_000,
    queryFn: () => client!.readContract({ address: USDC_ADDRESS, abi: erc20Abi, functionName: 'balanceOf', args: [owner as Address] }),
  })
}

export function useUsdcAllowance(owner: Address | undefined, spender: Address | undefined) {
  const client = usePublicClient({ chainId: CHAIN_ID })
  return useQuery({
    queryKey: ['usdc-allowance', owner, spender],
    enabled: Boolean(owner && spender && client),
    refetchInterval: 10_000,
    queryFn: () =>
      client!.readContract({
        address: USDC_ADDRESS,
        abi: erc20Abi,
        functionName: 'allowance',
        args: [owner as Address, spender as Address],
      }),
  })
}

/** Gas price in the native 18-decimal view, or undefined while loading. */
export function useGasPrice() {
  const client = usePublicClient({ chainId: CHAIN_ID })
  return useQuery({
    queryKey: ['gas-price'],
    enabled: Boolean(client),
    refetchInterval: 15_000,
    queryFn: () => client!.getGasPrice(),
  })
}

/**
 * Native gas is 18 decimals, ERC-20 USDC is 6: convert by dividing by 10^12, rounding up
 * so the displayed fee never understates what the wallet will spend.
 */
export function nativeToUsdc(native: bigint): bigint {
  const unit = 10n ** 12n
  return (native + unit - 1n) / unit
}
