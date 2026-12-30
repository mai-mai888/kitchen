import type { HTMLAttributes } from 'react'

type CardProps = HTMLAttributes<HTMLDivElement> & { interactive?: boolean }

export function Card({ className = '', interactive = false, ...props }: CardProps) {
  return <div className={`ui-card ${interactive ? 'ui-card--interactive' : ''} ${className}`} {...props} />
}
