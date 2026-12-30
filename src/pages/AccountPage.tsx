import { useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { PageTitle } from './RecipePages'

export function AccountPage({ user, onSignOut }: { user: User | null; onSignOut: () => void }) {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login')
  const [email, setEmail] = useState(user?.email ?? '')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!supabase) {
      setMessage('Supabase не настроен. Проверьте .env.local и перезапустите dev-сервер.')
      return
    }
    setBusy(true)
    setMessage('')
    try {
      if (mode === 'reset') {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}${window.location.pathname}#account` })
        setMessage(error ? `Не удалось отправить письмо: ${error.message}` : 'Если аккаунт существует, письмо для сброса пароля отправлено.')
      } else if (mode === 'register') {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: `${window.location.origin}${window.location.pathname}#account` } })
        if (error) setMessage(`Регистрация не выполнена: ${error.message}`)
        else if (data.session) setMessage('Аккаунт создан, вход выполнен.')
        else if (data.user?.identities?.length === 0) setMessage('Аккаунт с таким email уже существует. Попробуйте войти или сбросить пароль.')
        else setMessage('Запрос регистрации принят. Если подтверждение email включено в Supabase, подтвердите адрес по ссылке из письма.')
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        setMessage(error ? `Вход не выполнен: ${error.message}` : data.session ? '' : 'Supabase не вернул активную сессию. Проверьте настройки Auth проекта.')
      }
    } catch (error) {
      setMessage(`Не удалось связаться с Supabase: ${error instanceof Error ? error.message : 'неизвестная ошибка'}`)
    } finally {
      setBusy(false)
    }
  }

  if (user) return <div className="page-content inner-page account-page"><PageTitle title="Профиль" subtitle="Ваш аккаунт Уютная кухня." /><Card className="panel"><h2>Личные данные</h2><p className="account-email">{user.email}</p><p className="muted">Аккаунт создан {user.created_at ? new Date(user.created_at).toLocaleDateString('ru-RU') : '—'}</p><Button variant="outline" onClick={onSignOut}>Выйти из аккаунта</Button></Card></div>
  return <div className="page-content inner-page account-page"><PageTitle title={mode === 'register' ? 'Регистрация' : mode === 'reset' ? 'Сброс пароля' : 'Вход'} subtitle="Войдите или создайте аккаунт Уютная кухня." /><Card className="panel"><form className="stack" onSubmit={submit}><label className="field-label">Email<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>{mode !== 'reset' && <label className="field-label">Пароль<input type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={8} required value={password} onChange={e => setPassword(e.target.value)} /><small>Не менее 8 символов</small></label>}<Button type="submit" disabled={busy}>{busy ? 'Подождите…' : mode === 'register' ? 'Создать аккаунт' : mode === 'reset' ? 'Отправить письмо' : 'Войти'}</Button></form>{message && <p className="admin-error" role="status">{message}</p>}<div className="account-links">{mode !== 'login' && <Button variant="outline" onClick={() => { setMode('login'); setMessage('') }}>Войти</Button>}{mode !== 'register' && <Button variant="outline" onClick={() => { setMode('register'); setMessage('') }}>Регистрация</Button>}{mode !== 'reset' && <Button variant="soft" onClick={() => { setMode('reset'); setMessage('') }}>Забыли пароль?</Button>}</div></Card></div>
}
