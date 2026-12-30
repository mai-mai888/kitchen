import { lazy, Suspense, useEffect, useState, type CSSProperties } from 'react'
import type { User } from '@supabase/supabase-js'
import { AppShell } from './components/AppShell'
import { Button } from './components/Button'
import { Card } from './components/Card'
import { AnimatedInView } from './components/AnimatedInView'
import { ToggleButton } from './components/ToggleButton'
import { Pressable } from './components/Pressable'
import { Icon, type IconName } from './components/Icon'
import { recipes, type Recipe } from './data/recipes'
import { isRemoved } from './data/catalogFilter'
import { useLocalStorage } from './hooks/useLocalStorage'
import { Catalog, RecipeDetail, Roulette, PageTitle } from './pages/RecipePages'
import { Book, WeekMenu, ShoppingList, type Plan, type ShoppingItem } from './pages/KitchenPages'
import { PantryAssistant } from './pages/PantryAssistant'
import { AccountPage } from './pages/AccountPage'
import { supabase, mapRecipeRow } from './lib/supabase'
const AdminPage = lazy(() => import('./pages/AdminPage').then(m => ({ default: m.AdminPage })))
const tabs: { id: string; label: string; icon: IconName }[] = [
  { id: 'home', label: 'Главная', icon: 'home' }, { id: 'recipes', label: 'Рецепты', icon: 'recipes' }, { id: 'roulette', label: 'Выбор', icon: 'shuffle' }, { id: 'menu', label: 'Меню', icon: 'calendar' }, { id: 'book', label: 'Моя книга', icon: 'heart' },
]
const actions: { title: string; text: string; icon: IconName; screen: string }[] = [
  { title: 'Из продуктов', text: 'Что есть в холодильнике', icon: 'basket', screen: 'ingredients' }, { title: 'Рулетка', text: 'Выбор наугад', icon: 'shuffle', screen: 'roulette' }, { title: 'Покупки', text: 'Список продуктов', icon: 'list', screen: 'shopping' },
]
function currentScreen() { return window.location.hash.slice(1) || (window.location.pathname.replace(/\/$/, '') === '/admin' ? 'admin' : 'home') }
function App() {
  const [screen, setScreen] = useState(currentScreen)
  const [saved, setSaved] = useLocalStorage<string[]>('spk.saved', [])
  const [plan, setPlan] = useLocalStorage<Plan>('spk.plan', {})
  const [items, setItems] = useLocalStorage<ShoppingItem[]>('spk.shopping', [])
  const [notes, setNotes] = useLocalStorage('spk.notes', '')
  const [available, setAvailable] = useLocalStorage<string[]>('spk.pantry.available', [])
  const [excluded, setExcluded] = useLocalStorage<string[]>('spk.pantry.excluded', [])
  const [customProducts, setCustomProducts] = useLocalStorage<string[]>('spk.pantry.custom', [])
  const [user, setUser] = useState<User | null>(null)
  const [favoriteIds, setFavoriteIds] = useState<string[]>([])
  const [adminUserId, setAdminUserId] = useState<string | null>(null)
  const [anonymousFavorites, setAnonymousFavorites] = useLocalStorage<string[]>('spk.account.favorites.anonymous', [])
  const [authReady, setAuthReady] = useState(!supabase)
  const [authError, setAuthError] = useState('')
  const [dbRecipes, setDbRecipes] = useState<Recipe[]>([])
  const [dbLoading, setDbLoading] = useState(false)
  const [dailyDish, setDailyDish] = useLocalStorage<{ date: string; id: string } | null>('spk.daily-dish', null)
  const [today, setToday] = useState(() => new Date().toLocaleDateString('en-CA'))
  useEffect(() => { const timer = window.setInterval(() => setToday(new Date().toLocaleDateString('en-CA')), 30000); return () => window.clearInterval(timer) }, [])
  useEffect(() => {
    if (!supabase) return
    let active = true
    void supabase.auth.getSession().then(({ data, error }) => { if (!active) return; setUser(data.session?.user ?? null); setAuthReady(true); if (error) setAuthError(error.message) }).catch(() => { if (active) setAuthReady(true) })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => { setUser(session?.user ?? null); setAuthReady(true); if (!session) setAdminUserId(null) })
    return () => { active = false; listener.subscription.unsubscribe() }
  }, [])
  useEffect(() => {
    if (!supabase || !user) { setFavoriteIds([]); setAdminUserId(null); return }
    let active = true
    void supabase.from('profiles').select('id,role').eq('id', user.id).maybeSingle().then(({ data, error }) => { if (active) setAdminUserId(!error && data?.role === 'ADMIN' ? user.id : null) })
    void supabase.from('user_favorites').select('recipe_id').eq('user_id', user.id).then(({ data, error }) => { if (!active) return; if (error) setAuthError(error.message); else setFavoriteIds((data ?? []).map(r => r.recipe_id)) })
    return () => { active = false }
  }, [user?.id])
  useEffect(() => {
    if (!supabase || !user || !anonymousFavorites.length) return
    let active = true
    void (async () => {
      const { error } = await supabase!.from('user_favorites').upsert(anonymousFavorites.filter(id => /^[0-9a-f-]{36}$/i.test(id)).map(recipe_id => ({ user_id: user.id, recipe_id })), { onConflict: 'user_id,recipe_id', ignoreDuplicates: true })
      if (!active) return
      if (error) setAuthError(error.message)
      else { setAnonymousFavorites([]); const { data } = await supabase!.from('user_favorites').select('recipe_id').eq('user_id', user.id); if (active && data) setFavoriteIds(data.map(r => r.recipe_id)) }
    })()
    return () => { active = false }
  }, [user?.id, anonymousFavorites.length])
  useEffect(() => {
    if (!supabase) return
    let active = true; setDbLoading(true)
    void supabase.from('recipes').select('*, recipe_categories(name)').order('created_at', { ascending: false }).then(({ data, error }) => {
      if (!active) return
      if (error) setAuthError(error.message); else setDbRecipes((data ?? []).map(row => mapRecipeRow(row as Parameters<typeof mapRecipeRow>[0])))
      setDbLoading(false)
    })
    return () => { active = false }
  }, [screen])
  const fullRecipes = dbRecipes.filter(r => !isRemoved(r.title) && (r.servings ?? 0) > 0 && !!r.steps?.length && !!r.ingredientAmounts?.length && r.ingredientAmounts.length === r.ingredients.length && r.ingredientAmounts.every(i => i.name.trim() && i.amount !== null && Number.isFinite(i.amount) && i.amount > 0 && ['г', 'гр', 'кг', 'мл', 'л', 'шт', 'штука', 'шт.', 'зубчик', 'зубчика', 'зубчиков'].includes(i.unit.trim().toLocaleLowerCase('ru'))))
  useEffect(() => {
    if (!fullRecipes.length || (dailyDish?.date === today && fullRecipes.some(r => r.id === dailyDish.id))) return
    const other = fullRecipes.filter(r => r.id !== dailyDish?.id); const pool = other.length ? other : fullRecipes
    setDailyDish({ date: today, id: pool[Math.floor(Math.random() * pool.length)].id })
  }, [today, dbRecipes, dailyDish?.date, dailyDish?.id])
  useEffect(() => { const sync = () => { setScreen(currentScreen()); window.scrollTo(0, 0) }; window.addEventListener('hashchange', sync); return () => window.removeEventListener('hashchange', sync) }, [])
  const navigate = (next: string) => {
    if (next === 'admin') { window.location.assign('/admin'); return }
    if (window.location.pathname.replace(/\/$/, '') === '/admin') { window.location.assign(`/#${next}`); return }
    window.location.hash = next; setScreen(next); setAuthError('')
  }
  const toggleSave = async (id: string) => {
    if (!supabase) { setSaved(old => old.includes(id) ? old.filter(x => x !== id) : [...old, id]); return }
    if (!user) { setAnonymousFavorites(old => old.includes(id) ? old.filter(x => x !== id) : [...old, id]); return }
    const exists = favoriteIds.includes(id); const previous = favoriteIds
    setFavoriteIds(old => exists ? old.filter(x => x !== id) : [...old, id])
    const { error } = exists ? await supabase.from('user_favorites').delete().eq('user_id', user.id).eq('recipe_id', id) : await supabase.from('user_favorites').upsert({ user_id: user.id, recipe_id: id }, { onConflict: 'user_id,recipe_id', ignoreDuplicates: true })
    if (error) { setFavoriteIds(previous); setAuthError(error.message) }
  }
  const effectiveSaved = user ? favoriteIds : supabase ? anonymousFavorites : saved
  const allRecipes = [...dbRecipes, ...recipes].filter(r => !isRemoved(r.title))
  const daily = fullRecipes.find(r => r.id === dailyDish?.id)
  const recipe = screen.startsWith('recipe/') ? allRecipes.find(r => r.id === screen.slice(7)) : undefined
  const menuRecipe = screen.startsWith('menu/') ? screen.slice(5) : undefined
  const activeTab = tabs.find(t => t.id === screen)?.id ?? (recipe || screen.startsWith('recipes/') || screen === 'ingredients' ? 'recipes' : menuRecipe ? 'menu' : screen === 'shopping' || screen === 'account' ? 'book' : undefined)
  const recipeActions = { saved: effectiveSaved, toggleSave, navigate }
  let content
  if (screen === 'home') content = <HomePage navigate={navigate} recipe={daily} saved={!!daily && effectiveSaved.includes(daily.id)} onSave={() => daily && void toggleSave(daily.id)} />
  else if (screen === 'admin') content = <Suspense fallback={<div>Загружаем панель…</div>}><AdminPage navigate={navigate} /></Suspense>
  else if (screen === 'account') content = authReady ? <AccountPage user={user} onSignOut={() => { void supabase?.auth.signOut(); setFavoriteIds([]) }} /> : <div>Загружаем аккаунт…</div>
  else if (screen === 'recipes' || screen.startsWith('recipes/')) {
    let categoryKey: string | undefined
    if (screen.startsWith('recipes/')) {
      try { categoryKey = decodeURIComponent(screen.slice(8)) } catch { categoryKey = '' }
      if (!categoryKey) categoryKey = '\0'
    }
    content = <Catalog key={categoryKey ?? 'categories'} {...recipeActions} recipes={allRecipes} categoryRecipes={supabase ? dbRecipes.filter(r => !isRemoved(r.title)) : recipes.filter(r => !isRemoved(r.title))} categoryKey={categoryKey} loading={dbLoading} />
  }
  else if (recipe) content = <RecipeDetail recipe={recipe} {...recipeActions} addShopping={newItems => setItems(old => [...old, ...newItems.map(text => ({ id: crypto.randomUUID(), text, done: false }))])} />
  else if (screen === 'roulette') content = <Roulette navigate={navigate} recipes={allRecipes} saved={effectiveSaved} />
  else if (screen === 'menu' || (menuRecipe && allRecipes.some(r => r.id === menuRecipe))) content = <WeekMenu plan={plan} navigate={navigate} recipes={allRecipes} initialRecipe={menuRecipe} add={(day, id) => setPlan(old => ({ ...old, [day]: [...(old[day] ?? []), id] }))} remove={(day, id) => setPlan(old => ({ ...old, [day]: (old[day] ?? []).filter(x => x !== id) }))} />
  else if (screen === 'book') content = <Book {...recipeActions} items={items} setItems={setItems} notes={notes} setNotes={setNotes} recipes={allRecipes} />
  else if (screen === 'shopping') content = <div className="page-content inner-page"><PageTitle title="Список покупок" subtitle="Всё необходимое под рукой." /><Card className="panel"><ShoppingList items={items} setItems={setItems} /></Card></div>
  else if (screen === 'ingredients' || screen === 'assistant') content = <PantryAssistant available={available} setAvailable={setAvailable} excluded={excluded} setExcluded={setExcluded} customProducts={customProducts} setCustomProducts={setCustomProducts} {...recipeActions} />
  else content = <div className="page-content inner-page"><PageTitle title="Страница не найдена" subtitle="Вернитесь на главную." /><Button onClick={() => navigate('home')}>На главную</Button></div>
  return <AppShell><div className="mobile-frame"><header className="topbar">
    <Pressable className="brand-lockup" onClick={() => navigate('home')} aria-label="Уютная кухня — главная"><span className="brand-mark"><Icon name="flower" size={24} /></span><span className="brand-name">Уютная <span>кухня</span></span></Pressable>
    <div className="topbar-end"><span className="top-greeting">{user?.email ?? 'Добро пожаловать'}</span>{adminUserId && adminUserId === user?.id && <Pressable className="admin-shortcut" aria-label="Админ-панель" title="Админ-панель" onClick={() => navigate('admin')}>+</Pressable>}<Pressable className="icon-button" aria-label={user ? 'Профиль' : 'Войти'} onClick={() => navigate('account')}><Icon name={user ? 'heart' : 'settings'} size={20} /></Pressable></div>
  </header>{authError && <div className="page-content"><p className="admin-error" role="alert">Supabase: {authError}</p></div>}<div key={screen} className="screen-transition">{content}</div>
  {screen !== 'admin' && <nav className="bottom-nav" aria-label="Основная навигация" style={{ '--tab-index': Math.max(0, tabs.findIndex(t => t.id === activeTab)) } as CSSProperties}><span className={`nav-indicator ${activeTab ? '' : 'nav-indicator--hidden'}`} aria-hidden="true" />{tabs.map(t => <Pressable key={t.id} className={`nav-item ${activeTab === t.id ? 'nav-item--active' : ''}`} aria-current={activeTab === t.id ? 'page' : undefined} onClick={() => navigate(t.id)}><span className="nav-icon"><Icon name={t.icon} size={21} /></span><span>{t.label}</span></Pressable>)}</nav>}</div></AppShell>
}
function HomePage({ navigate, recipe, saved, onSave }: { navigate: (s: string) => void; recipe?: Recipe; saved: boolean; onSave: () => void }) {
  return <div className="page-content home-page"><section className="welcome-section" aria-labelledby="welcome-title"><div className="welcome-content"><p className="eyebrow">Добро пожаловать</p><h1 id="welcome-title">Что приготовим <em>сегодня?</em></h1><p className="welcome-copy">Идеи для вкусного дня на вашей кухне.</p><Button className="assistant-button" onClick={() => navigate('assistant')}><Icon name="sparkles" size={17} /> Спросить помощника <Icon name="arrow" size={16} /></Button></div><div className="welcome-art" aria-hidden="true"><Icon name="chef" size={58} /><span>✧</span></div></section>
    <section aria-labelledby="quick-title"><div className="section-heading"><h2 id="quick-title">Быстрый доступ</h2></div><div className="quick-grid">{actions.map((a, i) => <AnimatedInView key={a.screen} delay={i % 2 * 45}><Pressable className="quick-card" onClick={() => navigate(a.screen)}><span className="quick-icon"><Icon name={a.icon} size={21} /></span><span className="quick-copy"><strong>{a.title}</strong><span>{a.text}</span></span></Pressable></AnimatedInView>)}</div></section>
    <section aria-labelledby="recipe-title"><div className="section-heading"><h2 id="recipe-title">Блюдо дня</h2><span className="small-label">Для вдохновения</span></div>{recipe ? <AnimatedInView><Card className="recipe-card" interactive><Pressable className="recipe-main" onClick={() => navigate(`recipe/${recipe.id}`)}>{recipe.image && <img className="recipe-image" src={recipe.image} alt="" />}<span className="recipe-info"><span className="recipe-meta"><Icon name="clock" size={14} /> {recipe.minutes} мин · {recipe.category}</span><strong>{recipe.title}</strong><span className="recipe-link">Смотреть рецепт <Icon name="arrow" size={14} /></span></span></Pressable><ToggleButton checked={saved} label={saved ? 'Убрать из сохранённых' : 'Сохранить рецепт'} onChange={onSave}><Icon name="heart" size={19} /></ToggleButton></Card></AnimatedInView> : <p className="muted">Пока нет полных рецептов в базе.</p>}</section>
  </div>
}
export default App
