import { useEffect, useState } from 'react'
import { useChainNow } from '@/hooks/useMarkets'

/** Chain-anchored clock that re-renders every second. Contract checks always have the last word. */
export function useNow(): number {
  const [, setTick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000)
    return () => clearInterval(id)
  }, [])
  return useChainNow()
}
