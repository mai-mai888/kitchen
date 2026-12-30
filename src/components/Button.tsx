import type { ButtonHTMLAttributes } from 'react'
import { Pressable } from './Pressable'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'soft' | 'outline'
}

export function Button({ variant = 'primary', className = '', type = 'button', ...props }: ButtonProps) {
  return <Pressable type={type} className={`ui-button ui-button--${variant} ${className}`} {...props} />
}
