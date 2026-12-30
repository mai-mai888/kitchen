import { useEffect, useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase, supabaseConfigured } from '../lib/supabase'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { PageTitle } from './RecipePages'

type Props = { navigate: (screen: string) => void }
type RecipeRecord = { id: string; title: string; description: string; image_path: string | null; category_id: string | null; minutes: number; servings: number; ingredients: { name: string; amount: string; unit: string }[]; steps: string[]; origin: string; recipe_categories?: { name: string } | null }
type Draft = Omit<RecipeRecord, 'id' | 'recipe_categories'>
const emptyDraft: Draft = { title: '', description: '', image_path: null, category_id: null, minutes: 30, servings: 2, ingredients: [{ name: '', amount: '', unit: '' }], steps: [''], origin: '' }

export function AdminPage({ navigate }: Props) {
  const [user, setUser] = useState<User | null>(null)
  const [authorized, setAuthorized] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [recipes, setRecipes] = useState<RecipeRecord[]>([])
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([])
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [photo, setPhoto] = useState<File | null>(null)
  const [removePhoto, setRemovePhoto] = useState(false)
  const [busy, setBusy] = useState(false)
  const [categoryName, setCategoryName] = useState('')
  const [showCategories, setShowCategories] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)
  const editorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (editorOpen) editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [editorOpen, editing])

  useEffect(() => {
    if (!supabase) { setLoading(false); return }
    let alive = true
    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!alive) return
      if (sessionError) setError(`Не удалось прочитать сессию: ${sessionError.message}`)
      setUser(data.session?.user ?? null)
      setLoading(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      if (!session) { setAuthorized(false); setLoading(false) }
    })
    return () => { alive = false; listener.subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    if (!supabase || !user) { setAuthorized(false); return }
    let alive = true
    setLoading(true)
    setError('')
    void supabase.from('profiles').select('id,role').eq('id', user.id).maybeSingle().then(({ data, error: profileError }) => {
      if (!alive) return
      if (profileError) { setAuthorized(false); setError(`Не удалось проверить профиль ${user.id}: ${profileError.message}`) }
      else if (!data) { setAuthorized(false); setError(`Профиль для текущего Auth ID (${user.id}) не найден.`) }
      else {
        setAuthorized(data.id === user.id && data.role === 'ADMIN')
        if (data.id !== user.id) setError('ID профиля не совпадает с текущим Auth ID.')
        else if (data.role !== 'ADMIN') setError(`У текущего пользователя роль ${data.role}, ожидается ADMIN.`)
      }
      setLoading(false)
      if (data?.id === user.id && data.role === 'ADMIN') void loadData()
    })
    return () => { alive = false }
  }, [user?.id])

  async function loadData() {
    if (!supabase) return
    const [recipesResult, categoriesResult] = await Promise.all([
      supabase.from('recipes').select('*, recipe_categories(name)').order('updated_at', { ascending: false }),
      supabase.from('recipe_categories').select('id,name').order('name'),
    ])
    if (recipesResult.error) setError(recipesResult.error.message); else setRecipes((recipesResult.data ?? []) as RecipeRecord[])
    if (categoriesResult.error) setError(categoriesResult.error.message); else setCategories(categoriesResult.data ?? [])
  }

  async function signIn(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError('')
    const { error: authError } = await supabase!.auth.signInWithPassword({ email: email.trim(), password })
    if (authError) setError(authError.message)
    setBusy(false)
  }
  async function signOut() { await supabase?.auth.signOut(); setUser(null); setAuthorized(false) }
  function startNew() { editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); setEditing(null); setDraft({ ...emptyDraft, ingredients: [{ name: '', amount: '', unit: '' }], steps: [''] }); setPhoto(null); setRemovePhoto(false); setEditorOpen(true) }
  function startEdit(item: RecipeRecord) {
    setEditing(item.id); setEditorOpen(true); setDraft({ title: item.title, description: item.description, image_path: item.image_path, category_id: item.category_id, minutes: item.minutes, servings: item.servings, ingredients: item.ingredients?.length ? item.ingredients : [{ name: '', amount: '', unit: '' }], steps: item.steps?.length ? item.steps : [''], origin: item.origin }); setPhoto(null); setRemovePhoto(false)
  }
  async function deleteRecipe(item: RecipeRecord) {
    if (!window.confirm(`Удалить рецепт «${item.title}»? Это действие нельзя отменить.`) || !supabase) return
    setError('')
    if (item.image_path && !/^https:\/\//i.test(item.image_path)) { const { error: storageError } = await supabase.storage.from('recipe-photos').remove([item.image_path]); if (storageError) { setError(storageError.message); return } }
    const { error: deleteError } = await supabase.from('recipes').delete().eq('id', item.id)
    if (deleteError) setError(deleteError.message); else await loadData()
  }
  async function saveRecipe(event: React.FormEvent) {
    event.preventDefault(); if (!supabase) return
    setBusy(true); setError('')
    let imagePath = draft.image_path
    if (removePhoto && imagePath) {
      const { error: storageError } = !/^https:\/\//i.test(imagePath)
        ? await supabase.storage.from('recipe-photos').remove([imagePath]) : { error: null }
      if (storageError) { setError(storageError.message); setBusy(false); return }
      imagePath = null
    }
    if (photo) {
      const extension = photo.name.split('.').pop()?.toLowerCase() || 'jpg'
      const path = `${crypto.randomUUID()}.${extension}`
      const { error: uploadError } = await supabase.storage.from('recipe-photos').upload(path, photo, { upsert: false, contentType: photo.type })
      if (uploadError) { setError(uploadError.message); setBusy(false); return }
      if (imagePath && !/^https:\/\//i.test(imagePath)) await supabase.storage.from('recipe-photos').remove([imagePath])
      imagePath = path
    }
    const payload = { ...draft, image_path: imagePath, title: draft.title.trim(), description: draft.description.trim(), origin: draft.origin.trim(), ingredients: draft.ingredients.filter(i => i.name.trim()), steps: draft.steps.map(s => s.trim()).filter(Boolean) }
    const result = editing ? await supabase.from('recipes').update(payload).eq('id', editing) : await supabase.from('recipes').insert(payload)
    if (result.error) setError(result.error.message)
    else { await loadData(); startNew() }
    setBusy(false)
  }
  async function addCategory(event: React.FormEvent) {
    event.preventDefault(); if (!supabase || !categoryName.trim()) return
    const { error: categoryError } = await supabase.from('recipe_categories').insert({ name: categoryName.trim() })
    if (categoryError) setError(categoryError.message); else { setCategoryName(''); await loadData() }
  }
  async function deleteCategory(category: { id: string; name: string }) {
    if (!window.confirm(`Удалить категорию «${category.name}»?`) || !supabase) return
    const { error: categoryError } = await supabase.from('recipe_categories').delete().eq('id', category.id)
    if (categoryError) setError(categoryError.message); else await loadData()
  }
  function publicPhoto(path: string | null) { return path ? (/^https:\/\//i.test(path) ? path : supabase!.storage.from('recipe-photos').getPublicUrl(path).data.publicUrl) : null }

  if (!supabaseConfigured) return <div className="page-content admin-page"><PageTitle title="Админ-панель" subtitle="Управление рецептами Уютная кухня." /><Card className="panel"><p>Supabase пока не настроен. Добавьте URL и anon key проекта в локальный файл <code>.env</code>, затем примените SQL-миграцию из <code>supabase/migrations</code>.</p><p className="muted">Админ-панель и постоянное сохранение будут недоступны, пока backend не подключён.</p><Button variant="soft" onClick={() => navigate('home')}>На главную</Button></Card></div>
  if (loading) return <div className="page-content admin-page"><p className="muted">Проверяем доступ…</p></div>
  if (!user) return <div className="page-content admin-page"><PageTitle title="Вход администратора" subtitle="Доступ только для владельца сайта с ролью ADMIN." /><Card className="panel admin-auth"><form className="stack" onSubmit={signIn}><label className="field-label">Email<input type="email" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} /></label><label className="field-label">Пароль<input type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} /></label><Button type="submit" disabled={busy}>{busy ? 'Входим…' : 'Войти'}</Button></form><Button variant="outline" onClick={() => navigate('home')}>На главную</Button>{error && <p className="admin-error" role="alert">{error}</p>}</Card></div>
  if (!authorized) return <div className="page-content admin-page"><PageTitle title="Нет доступа" subtitle="Для этого раздела требуется роль ADMIN." /><Card className="panel"><p>Ваш аккаунт вошёл, но не имеет прав владельца.</p>{error && <p className="admin-error" role="alert">{error}</p>}<Button variant="outline" onClick={signOut}>Выйти</Button><Button variant="soft" onClick={() => navigate('home')}>На главную</Button></Card></div>

  const visible = recipes.filter(r => `${r.title} ${r.description} ${r.origin} ${r.recipe_categories?.name ?? ''}`.toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru')))
  return <div className="page-content admin-page">
    <div className="admin-heading"><PageTitle title="Админ-панель" subtitle="Рецепты и категории." /><div className="admin-toolbar"><span className="admin-count">Всего рецептов: <strong>{recipes.length}</strong></span><Button onClick={startNew}>＋ Добавить рецепт</Button><Button variant="outline" onClick={signOut}>Выйти</Button></div></div>
    {error && <p className="admin-error" role="alert">{error}</p>}
    <Card className="panel"><div className="admin-list-heading"><h2>Рецепты</h2><Button variant="soft" onClick={() => setShowCategories(!showCategories)}>Категории</Button></div><label className="search-field"><span aria-hidden="true">⌕</span><input placeholder="Найти рецепт" value={query} onChange={e => setQuery(e.target.value)} /></label>
      {showCategories && <section className="admin-categories"><form className="inline-form" onSubmit={addCategory}><input className="admin-input" placeholder="Новая категория" value={categoryName} onChange={e => setCategoryName(e.target.value)} /><Button type="submit">Добавить</Button></form>{categories.map(c => <div className="line-row" key={c.id}><span>{c.name}</span><Button variant="outline" onClick={() => deleteCategory(c)}>Удалить</Button></div>)}</section>}
      <div className="admin-recipe-list">{visible.map(item => <div className="admin-recipe" key={item.id}>{publicPhoto(item.image_path) && <img src={publicPhoto(item.image_path)!} alt="" />}<div><strong>{item.title}</strong><span>{item.recipe_categories?.name ?? 'Без категории'} · {item.minutes} мин · {item.servings} порц.</span></div><Button variant="soft" onClick={() => startEdit(item)}>Изменить</Button><Button variant="outline" onClick={() => void deleteRecipe(item)}>Удалить</Button></div>)}</div>
    </Card>
    {editing !== null || editorOpen ? <div ref={editorRef}><Card className="panel admin-editor"><div className="admin-list-heading"><h2>{editing ? 'Редактирование рецепта' : 'Новый рецепт'}</h2><Button variant="outline" onClick={() => { setEditorOpen(false); setEditing(null) }}>Закрыть</Button></div>
      <form className="stack" onSubmit={saveRecipe}>
        <label className="field-label">Название<input required maxLength={160} value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} /></label>
        <label className="field-label">Описание<textarea required rows={3} value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} /></label>
        <label className="field-label">Фотография<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setPhoto(e.target.files?.[0] ?? null)} /></label>
        {draft.image_path && <div className="admin-photo-preview"><img src={publicPhoto(draft.image_path) ?? ''} alt="Текущая фотография" />{photo && <span>Выбрана новая фотография: {photo.name}</span>}<label><input type="checkbox" checked={removePhoto} onChange={e => setRemovePhoto(e.target.checked)} /> Удалить фотографию</label></div>}
        <label className="field-label">Категория<select value={draft.category_id ?? ''} onChange={e => setDraft({ ...draft, category_id: e.target.value || null })}><option value="">Без категории</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <div className="admin-two-col"><label className="field-label">Время (мин)<input type="number" min="1" max="1440" required value={draft.minutes} onChange={e => setDraft({ ...draft, minutes: Number(e.target.value) })} /></label><label className="field-label">Порций<input type="number" min="1" max="100" required value={draft.servings} onChange={e => setDraft({ ...draft, servings: Number(e.target.value) })} /></label></div>
        <fieldset className="admin-fieldset"><legend>Ингредиенты</legend>{draft.ingredients.map((ingredient, index) => <div className="admin-ingredient-row" key={index}><input aria-label="Ингредиент" placeholder="Название" value={ingredient.name} onChange={e => setDraft({ ...draft, ingredients: draft.ingredients.map((x, i) => i === index ? { ...x, name: e.target.value } : x) })} /><input aria-label="Количество" placeholder="Кол-во" value={ingredient.amount} onChange={e => setDraft({ ...draft, ingredients: draft.ingredients.map((x, i) => i === index ? { ...x, amount: e.target.value } : x) })} /><input aria-label="Единица" placeholder="Ед." value={ingredient.unit} onChange={e => setDraft({ ...draft, ingredients: draft.ingredients.map((x, i) => i === index ? { ...x, unit: e.target.value } : x) })} /><Button type="button" variant="outline" aria-label="Удалить ингредиент" onClick={() => setDraft({ ...draft, ingredients: draft.ingredients.filter((_, i) => i !== index) })}>×</Button></div>)}<Button type="button" variant="soft" onClick={() => setDraft({ ...draft, ingredients: [...draft.ingredients, { name: '', amount: '', unit: '' }] })}>＋ Ингредиент</Button></fieldset>
        <fieldset className="admin-fieldset"><legend>Шаги приготовления</legend>{draft.steps.map((step, index) => <div className="admin-step-row" key={index}><span>{index + 1}.</span><textarea required rows={2} aria-label={`Шаг ${index + 1}`} value={step} onChange={e => setDraft({ ...draft, steps: draft.steps.map((x, i) => i === index ? e.target.value : x) })} /><Button type="button" variant="outline" aria-label="Удалить шаг" onClick={() => setDraft({ ...draft, steps: draft.steps.filter((_, i) => i !== index) })}>×</Button></div>)}<Button type="button" variant="soft" onClick={() => setDraft({ ...draft, steps: [...draft.steps, ''] })}>＋ Шаг</Button></fieldset>
        <label className="field-label">Страна или регион происхождения<input value={draft.origin} onChange={e => setDraft({ ...draft, origin: e.target.value })} /></label>
        <Button type="submit" disabled={busy}>{busy ? 'Сохраняем…' : 'Сохранить рецепт'}</Button>
      </form>
    </Card></div> : null}
  </div>
}
