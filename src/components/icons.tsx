import type { ReactNode, SVGProps } from 'react'

/**
 * Outcome icon set. Rules: 24px grid, 1.75px stroke, round caps and joins, 2px inner padding,
 * and every glyph keeps one open "gap" in its outline: the split that the product is named for.
 */
const P: Record<string, ReactNode> = {
  home: <><path d="M4 11.5 12 5l8 6.5" /><path d="M6 10.5V19h4.5v-4.5h3V19H18v-8.5" /></>,
  markets: <><path d="M4 5h6v6H4zM14 5h6v3h-6zM14 12h6v7h-6zM4 15h6v4H4z" /></>,
  wallet: <><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6H18v3" /><path d="M4 8.5V17a2 2 0 0 0 2 2h12a1 1 0 0 0 1-1v-9H6.5A2.5 2.5 0 0 1 4 8.5Z" /><circle cx="15.5" cy="13.5" r="1" /></>,
  deposit: <><path d="M12 4v9" /><path d="m8.5 10 3.5 3.5 3.5-3.5" /><path d="M5 15v2.5A1.5 1.5 0 0 0 6.5 19h11a1.5 1.5 0 0 0 1.5-1.5V15" /></>,
  send: <><path d="M9 15 19 5" /><path d="M10 5h9v9" /><path d="M5 11v6.5A1.5 1.5 0 0 0 6.5 19H13" /></>,
  search: <><circle cx="11" cy="11" r="6" /><path d="m16 16 4 4" /></>,
  clock: <><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M12 7.5V12l3 2" /></>,
  pool: <><ellipse cx="12" cy="7" rx="6.5" ry="2.8" /><path d="M5.5 7v5c0 1.5 2.9 2.8 6.5 2.8s6.5-1.3 6.5-2.8V7" /><path d="M5.5 12v5c0 1.5 2.9 2.8 6.5 2.8" /></>,
  yes: <><path d="M20 12a8 8 0 1 1-3-6.2" /><path d="m8.5 12 2.5 2.5 5-5.5" /></>,
  no: <><path d="M20 12a8 8 0 1 1-8-8" /><path d="m9 9 6 6M15 9l-6 6" /></>,
  copy: <><rect x="8.5" y="8.5" width="10.5" height="10.5" rx="2" /><path d="M15.5 8.5V6A1.5 1.5 0 0 0 14 4.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5" /></>,
  check: <><path d="m5 12.5 4.5 4.5L19 7.5" /></>,
  qr: <><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z" /><path d="M14 14h2.5v2.5H14zM18 18h2M18 14v2M14 19v1" /></>,
  external: <><path d="M13 5h6v6" /><path d="m19 5-8 8" /><path d="M17 14v3.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 5 17.5v-9A1.5 1.5 0 0 1 6.5 7H10" /></>,
  back: <><path d="m14 6-6 6 6 6" /></>,
  next: <><path d="m10 6 6 6-6 6" /></>,
  close: <><path d="m6 6 12 12M18 6 6 18" /></>,
  evm: <><path d="m12 3.5 6 8.5-6 8.5L6 12z" /><path d="M6 12h12" /></>,
  passkey: <><circle cx="9.5" cy="9" r="3.5" /><path d="M3.5 19c.4-2.7 2.7-4.5 6-4.5 1 0 1.9.2 2.7.5" /><path d="M16 14.5v6M16 17h3M16 20h2" /></>,
  info: <><path d="M20 12a8 8 0 1 1-8-8" /><path d="M12 11v5M12 8v.01" /></>,
  warn: <><path d="M12 4.5 20 18H4z" /><path d="M12 10v4M12 16.5v.01" /></>,
  spinner: <><path d="M12 4a8 8 0 1 0 8 8" /></>,
  calendar: <><rect x="4.5" y="6" width="15" height="13.5" rx="2" /><path d="M8 4v4M16 4v4M4.5 10.5h15" /></>,
  bolt: <><path d="m13 3.5-7 10h5l-1 7 7-10h-5z" /></>,
  all: <><circle cx="8" cy="8" r="3" /><circle cx="16" cy="8" r="3" /><circle cx="8" cy="16" r="3" /><path d="M16 13v6M13 16h6" /></>,
  macro: <><path d="M4.5 19.5V5" /><path d="M4.5 19.5H20" /><path d="M8 15v-3M12 15V9M16 15v-5" /><path d="m7 8 4-2 3 2 4-3" /></>,
  crypto: <><path d="M12 3.5 19 7.5v9L12 20.5 5 16.5v-9z" /><path d="M9.5 9.5h4a1.5 1.5 0 0 1 0 3h-4m0 0h4.3a1.5 1.5 0 0 1 0 3H9.5M9.5 8v8" /></>,
  politics: <><path d="M6 20V5" /><path d="M6 5.5c3-1.6 5 1.6 8 0 1.5-.8 2.8-.8 4-.3v7c-1.2-.5-2.5-.5-4 .3-3 1.6-5-1.6-8 0" /></>,
  sports: <><circle cx="12" cy="12" r="8" /><path d="m12 8 3.2 2.3-1.2 3.8h-4l-1.2-3.8z" /><path d="M12 4v4M15.2 10.3 19 9M14 14.1l2.3 3.2M10 14.1l-2.3 3.2M8.8 10.3 5 9" /></>,
  tech: <><rect x="7" y="7" width="10" height="10" rx="2" /><path d="M10 4v3M14 4v3M10 17v3M14 17v3M4 10h3M4 14h3M17 10h3M17 14h3" /></>,
  culture: <><path d="m12 4 2.1 5 5.4.5-4.1 3.6 1.3 5.3L12 15.7 7.3 18.4l1.3-5.3-4.1-3.6 5.4-.5z" /></>,
  receipt: <><path d="M6 4.5h12v15l-3-1.8-3 1.8-3-1.8-3 1.8z" /><path d="M9 9h6M9 12.5h4" /></>,
  swap: <><path d="M5 8h13l-3-3M19 16H6l3 3" /></>,
  chevron: <><path d="m7 10 5 5 5-5" /></>,
  logout: <><path d="M14 5H6.5A1.5 1.5 0 0 0 5 6.5v11A1.5 1.5 0 0 0 6.5 19H14" /><path d="M10 12h10M17 9l3 3-3 3" /></>,
  sliders: <><path d="M5 7h8M17 7h2M5 17h2M11 17h8" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  climate: <><circle cx="12" cy="12" r="3.5" /><path d="M12 3.5V5.5M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6 18 18M6 18l1.4-1.4M16.6 7.4 18 6" /></>,
  other: <><circle cx="6.5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="17.5" cy="12" r="1.5" /></>,
  portfolio: <><rect x="4" y="7.5" width="16" height="11.5" rx="2" /><path d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5M4 12.5h16" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  about: <><circle cx="12" cy="12" r="8" /><path d="M12 11.5V16M12 8.2v.01" /></>,
}

export type IconName = keyof typeof P

export function Icon({ name, size = 20, ...rest }: { name: IconName; size?: number } & Omit<SVGProps<SVGSVGElement>, 'name'>) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...rest}>
      {P[name]}
    </svg>
  )
}

export const ICON_NAMES = Object.keys(P) as IconName[]

/** Brand mark: a ring split into a mint arc and a coral arc around a violet core. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <path d="M16 3.5a12.5 12.5 0 0 1 11.6 7.9" fill="none" stroke="#54d9a4" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M28.4 17.5A12.5 12.5 0 0 1 16 28.5" fill="none" stroke="#ff879c" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M13 28.2A12.5 12.5 0 0 1 3.5 16 12.5 12.5 0 0 1 12 4" fill="none" stroke="#f4f7ff" strokeWidth="4.5" strokeLinecap="round" opacity="0.9" />
      <circle cx="16" cy="16" r="3.4" fill="#a89aff" />
    </svg>
  )
}

export function GoogleMark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.2 5.4-4.7 7.1l7.6 5.9c4.4-4.1 6.9-10.1 6.9-17.5z" />
      <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  )
}
