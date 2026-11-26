import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'

export const springs = {
  snappy: { type: 'spring', stiffness: 420, damping: 32 } as const,
  gentle: { type: 'spring', stiffness: 300, damping: 26 } as const,
  sheet: { type: 'spring', stiffness: 400, damping: 36 } as const,
}

interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  /** Consumer money flows get the 3px spectral strip. */
  spectral?: boolean
  children: ReactNode
}

/** Bottom sheet on mobile, centered dialog from `sm` up. Esc, backdrop and the close button all dismiss it. */
export default function Sheet({ open, onClose, title, spectral = true, children }: SheetProps) {
  const panel = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    panel.current?.focus()
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  // Portal to <body>: ancestors with backdrop-filter or transforms (the floating header) would otherwise become the containing block of `fixed` and push the dialog off-center.
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <motion.section
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            tabIndex={-1}
            className="relative flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden border border-line-strong outline-none"
            style={{
              background: 'rgba(22,18,31,0.96)',
              boxShadow: '0 -8px 48px rgba(0,0,0,0.5)',
            }}
            initial={{ y: 48, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 48, opacity: 0 }}
            transition={springs.sheet}
            onClick={(e) => e.stopPropagation()}
          >
            {spectral && <div className="accent-strip shrink-0" />}
            <div className="flex shrink-0 justify-center pt-2.5 sm:hidden">
              <div className="h-1 w-10 rounded-full bg-white/20" />
            </div>
            <header className="flex shrink-0 items-center justify-between px-5 pb-2 pt-3">
              <h2 className="label !text-ink">{title}</h2>
              <button aria-label="Đóng" className="-mr-2 flex size-11 items-center justify-center rounded-xl text-subtle transition-colors hover:bg-white/5 hover:text-ink" onClick={onClose}>
                <X className="size-5" />
              </button>
            </header>
            <div className="overflow-y-auto px-5 pb-6 pt-1">{children}</div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
