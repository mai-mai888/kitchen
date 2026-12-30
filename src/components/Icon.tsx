import type { CSSProperties, ReactNode } from 'react'

export type IconName = 'flower' | 'home' | 'recipes' | 'sparkles' | 'calendar' | 'heart' | 'settings' | 'basket' | 'search' | 'shuffle' | 'list' | 'arrow' | 'clock' | 'check' | 'chef'

const paths: Record<IconName, ReactNode> = {
  flower: <><path d="M12 9c-5-8-9 0-4 3-6 4 1 10 4 4 4 6 10-1 4-4 6-4 0-10-4-3Z"/><circle cx="12" cy="12" r="2"/></>,
  home: <><path d="m3 10 9-7 9 7v10h-6v-6H9v6H3Z"/></>,
  recipes: <><path d="M5 4h13a2 2 0 0 1 2 2v14H7a3 3 0 0 1-3-3V5a1 1 0 0 1 1-1Z"/><path d="M4 16h16M8 8h8M8 11h6"/></>,
  sparkles: <><path d="m12 3 2.1 6.9L21 12l-6.9 2.1L12 21l-2.1-6.9L3 12l6.9-2.1Z"/><path d="m19 3 .7 2.3L22 6l-2.3.7L19 9l-.7-2.3L16 6l2.3-.7Z"/></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h2m4 0h2m-8 3h2"/></>,
  heart: <path d="M20.5 8.5c0 4.5-8.5 10-8.5 10s-8.5-5.5-8.5-10a4.5 4.5 0 0 1 8.5-2 4.5 4.5 0 0 1 8.5 2Z"/>,
  settings: <><path d="m9.5 3-.6 2.4-2 .9-2.2-.9-2 3.5 1.8 1.6v2.9l-1.8 1.7 2 3.5 2.3-.9 2 .9.5 2.4h4.1l.6-2.4 2-.9 2.2.9 2-3.5-1.8-1.7v-2.9l1.8-1.6-2-3.5-2.2.9-2-.9-.6-2.4Z"/><circle cx="11.6" cy="12" r="3"/></>,
  basket: <><path d="M3 10h18l-2 9H5ZM7 10l4-7m6 7-4-7M9 13v3m6-3v3"/></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15 15 5 5"/></>,
  shuffle: <><path d="M3 6h3c5 0 7 12 12 12h3m-4-4 4 4-4 4M3 18h3c2 0 3.5-2 5-5m2-3c1.5-2.5 3-4 5-4h3m-4-4 4 4-4 4"/></>,
  list: <><rect x="5" y="4" width="15" height="17" rx="2"/><path d="M9 8h7m-7 4h7m-7 4h5M3 8h2m-2 4h2m-2 4h2"/></>,
  arrow: <><path d="M4 12h15m-6-6 6 6-6 6"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  check: <path d="m4 12 5 5L20 6"/>,
  chef: <><path d="M7 14v6h10v-6a5 5 0 0 0 1-9 5 5 0 0 0-6-2 5 5 0 0 0-6 2 5 5 0 0 0 1 9ZM7 17h10"/></>,
}

export function Icon({ name, size = 22, style }: { name: IconName; size?: number; style?: CSSProperties }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style}>{paths[name]}</svg>
}
