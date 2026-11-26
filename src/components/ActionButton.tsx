import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'

/** Split action: a label cell and a square icon cell separated by a 6px gap in the page colour. */
export function ActionLink({ to, children, className = '' }: { to: string; children: ReactNode; className?: string }) {
  return (
    <Link to={to} className={`btn-primary btn-split ${className}`}>
      <span className="btn-split__label">{children}</span>
      <span className="btn-split__icon" aria-hidden><ArrowUpRight className="size-5" /></span>
    </Link>
  )
}

export function ActionButton({ children, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className={`btn-primary btn-split ${className}`} {...props}>
      <span className="btn-split__label">{children}</span>
      <span className="btn-split__icon" aria-hidden><ArrowUpRight className="size-5" /></span>
    </button>
  )
}
