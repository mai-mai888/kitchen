import type { ButtonHTMLAttributes } from 'react'

export function Pressable({ className = '', type = 'button', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={`pressable ${className}`} {...props} />
}
