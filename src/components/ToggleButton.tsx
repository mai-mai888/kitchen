import { Pressable } from './Pressable'
import type { ReactNode } from 'react'

export function ToggleButton({ checked, onChange, label, children }: { checked: boolean; onChange: () => void; label: string; children: ReactNode }) {
  return <Pressable className={`toggle-button ${checked ? 'toggle-button--checked' : ''}`} aria-label={label} aria-pressed={checked} onClick={onChange}>
    <span className="toggle-button__icon" key={String(checked)}>{children}</span>
  </Pressable>
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return <Pressable className={`ui-switch ${checked ? 'ui-switch--checked' : ''}`} role="switch" aria-checked={checked} aria-label={label} onClick={onChange}>
    <span className="ui-switch__thumb" />
  </Pressable>
}
