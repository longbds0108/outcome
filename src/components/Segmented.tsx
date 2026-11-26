import { motion } from 'framer-motion'
import { springs } from '@/components/Sheet'

interface Option<T extends string> {
  id: T
  label: string
  count?: number
}

/** Pill tabs with a sliding indicator. `groupId` must be unique per instance on a page. */
export default function Segmented<T extends string>({
  groupId,
  value,
  onChange,
  options,
  full = false,
}: {
  groupId: string
  value: T
  onChange: (v: T) => void
  options: Option<T>[]
  full?: boolean
}) {
  return (
    <div role="tablist" className={`${full ? 'flex w-full' : 'inline-flex'} gap-1 rounded-full border border-line p-1`}>
      {options.map((o) => {
        const active = o.id === value
        return (
          <button
            key={o.id}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.id)}
            className={`relative flex min-h-10 items-center justify-center gap-1.5 rounded-full px-4 text-[0.75rem] font-medium uppercase tracking-[0.04em] transition-colors ${full ? 'flex-1' : ''} ${active ? 'text-[#160d22]' : 'text-ink-2 hover:text-ink'}`}
          >
            {active && (
              <motion.span layoutId={`seg-${groupId}`} transition={springs.snappy} className="absolute inset-0 rounded-full border border-[rgba(223,195,255,0.78)]" style={{ background: 'linear-gradient(112deg,#9b5de5,#b78afa)' }} />
            )}
            <span className="relative">{o.label}</span>
            {o.count !== undefined && (
              <span className={`relative rounded-full px-1.5 text-[0.72rem] tabular-nums ${active ? 'bg-black/15' : 'bg-white/10'}`}>{o.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
