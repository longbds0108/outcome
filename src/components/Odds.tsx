import { useEffect, useRef, useState, type ReactNode } from 'react'
import { motion, type HTMLMotionProps } from 'framer-motion'
import { sharePct } from '@/lib/format'

/** Eases toward a live value. Only moves when the real value changes; first render shows the value as-is. */
export function useLerpedNumber(target: number, speed = 0.16): number {
  const [display, setDisplay] = useState(target)
  const current = useRef(target)
  useEffect(() => {
    let raf = 0
    const tick = () => {
      current.current += (target - current.current) * speed
      if (Math.abs(target - current.current) < 0.0005) current.current = target
      setDisplay(current.current)
      if (current.current !== target) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, speed])
  return display
}

export function AnimatedNumber({ value, format }: { value: number; format: (n: number) => string }) {
  const shown = useLerpedNumber(value)
  return <span className="tabular-nums">{format(shown)}</span>
}

/** Donut showing the Yes share of the pool. Grey with a dash while the pool is empty. */
export function OddsRing({ yes, no, size = 76 }: { yes: bigint; no: bigint; size?: number }) {
  const total = yes + no
  const pct = sharePct(yes, total)
  const stroke = size >= 90 ? 10 : 8
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const animated = useLerpedNumber(total === 0n ? 0 : pct)
  const yesLen = (animated / 100) * c
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={total === 0n ? 'Chưa có vốn trong pool' : `Yes ${pct.toFixed(0)}%, No ${(100 - pct).toFixed(0)}%`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} stroke={total === 0n ? 'rgba(255,255,255,0.08)' : 'var(--no)'} opacity={total === 0n ? 1 : 0.85} />
        {total > 0n && (
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} stroke="var(--yes)" strokeLinecap="round" strokeDasharray={`${yesLen} ${c}`} />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="display font-bold tabular-nums" style={{ fontSize: size * 0.27 }}>{total === 0n ? '–' : `${Math.round(animated)}%`}</span>
        <span className="mt-0.5 text-[0.72rem] font-semibold uppercase tracking-wider text-subtle">Yes</span>
      </div>
    </div>
  )
}

/** Entrance wrapper: opacity plus a small rise. Index staggers siblings. */
export function Reveal({ children, index = 0, ...rest }: { children: ReactNode; index?: number } & Omit<HTMLMotionProps<'div'>, 'children'>) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: Math.min(index, 8) * 0.04, ease: [0.25, 0.1, 0.25, 1] }}
      {...rest}
    >
      {children}
    </motion.div>
  )
}
