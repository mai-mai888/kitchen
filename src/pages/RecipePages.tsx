import { useState } from 'react'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { recipes as demoRecipes, type Recipe, getIngredientAmount, formatStep, getShoppingAmount } from '../data/recipes'
import { Icon } from '../components/Icon'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { ToggleButton } from '../components/ToggleButton'
import { AnimatedInView } from '../components/AnimatedInView'
import { Pressable } from '../components/Pressable'

export type Navigate = (screen: string) => void
export const categories = ['Все', 'Завтрак', 'Обед', 'Ужин', 'Десерт'] as const

export function PageTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return <div className="page-title"><p className="eyebrow">Уютная кухня</p><h1>{title}</h1><p>{subtitle}</p></div>
}

export function RecipeRow({ recipe, saved, onSave, navigate }: { recipe: Recipe; saved: boolean; onSave: () => void; navigate: Navigate }) {
  return <Card className="list-recipe" interactive>
    <Pressable className="list-recipe-main" onClick={() => navigate(`recipe/${recipe.id}`)}>
      {recipe.image ? <img className="recipe-symbol recipe-symbol--photo" src={recipe.image} alt="" /> : <span className="recipe-symbol" aria-hidden="true">{recipe.category === 'Завтрак' ? '🥣' : recipe.category === 'Десерт' ? '🍎' : recipe.category === 'Обед' ? '🥗' : '🍝'}</span>}
      <span className="list-recipe-copy"><strong>{recipe.title}</strong><span className="recipe-meta"><Icon name="clock" size={14} /> {recipe.minutes} мин · {recipe.category}</span></span>
    </Pressable>
    <ToggleButton checked={saved} label={`${saved ? 'Убрать' : 'Сохранить'}: ${recipe.title}`} onChange={onSave}><Icon name="heart" size={20} /></ToggleButton>
  </Card>
}

type RecipeActions = { saved: string[]; toggleSave: (id: string) => void; navigate: Navigate }

export function Catalog(props: RecipeActions & { recipes?: Recipe[]; loading?: boolean }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string>('Все')
  const [time, setTime] = useState('any')
  const source = props.recipes ?? demoRecipes
  const filtered = source.filter(r => (category === 'Все' || r.category === category) && (time === 'any' || r.minutes <= Number(time)) && `${r.title} ${r.ingredients.join(' ')}`.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru')))
  return <div className="page-content inner-page">
    <PageTitle title="Каталог рецептов" subtitle="Идеи для каждого настроения." />
    <label className="search-field"><Icon name="search" size={19} /><input placeholder="Поиск блюда или продукта" value={query} onChange={e => setQuery(e.target.value)} /></label>
    <div className="chip-row" aria-label="Категории">{categories.map(c => <Pressable key={c} className={`chip ${category === c ? 'chip--active' : ''}`} aria-pressed={category === c} onClick={() => setCategory(c)}>{c}</Pressable>)}</div>
    <label className="field-label">Время приготовления<select value={time} onChange={e => setTime(e.target.value)}><option value="any">Любое время</option><option value="20">До 20 минут</option><option value="30">До 30 минут</option><option value="45">До 45 минут</option></select></label>
    <div className="section-heading"><h2>Рецепты</h2><span className="small-label">{filtered.length} найдено</span></div>
    {props.loading && <p className="muted">Загружаем опубликованные рецепты…</p>}
    <div className="stack">{filtered.map(r => <AnimatedInView key={r.id}><RecipeRow recipe={r} saved={props.saved.includes(r.id)} onSave={() => props.toggleSave(r.id)} navigate={props.navigate} /></AnimatedInView>)}</div>
    {!filtered.length && !props.loading && <p className="empty-state">Ничего не найдено. Попробуйте другой поиск или фильтр.</p>}
  </div>
}


export function RecipeDetail({ recipe, saved, toggleSave, navigate, addShopping }: RecipeActions & { recipe: Recipe; addShopping: (items: string[]) => void }) {
  const [servings, setServings] = useState(recipe.servings ?? 2)
  const [added, setAdded] = useState(false)
  const ingredientNames = recipe.ingredientAmounts?.map(i => i.name) ?? recipe.ingredients
  return <div className="page-content inner-page">
    <Button variant="outline" onClick={() => navigate('recipes')}>← Каталог</Button>
    {recipe.image ? <img className="detail-image" src={recipe.image} alt={recipe.imageAlt ?? recipe.title} /> : false}
    <PageTitle title={recipe.title} subtitle={recipe.description} />
    <div className="detail-actions"><span className="recipe-meta"><Icon name="clock" size={16} /> {recipe.minutes} мин · {recipe.category}</span><ToggleButton checked={saved.includes(recipe.id)} label={saved.includes(recipe.id) ? 'Убрать из избранного' : 'В избранное'} onChange={() => toggleSave(recipe.id)}><Icon name="heart" /></ToggleButton></div>
    {recipe.servings && <div className="servings-control"><span>Порции</span><div><Pressable className="servings-step" aria-label="Уменьшить количество порций" disabled={servings <= 1} onClick={() => setServings(v => Math.max(1, v - 1))}>−</Pressable><strong aria-live="polite">{servings}</strong><Pressable className="servings-step" aria-label="Увеличить количество порций" disabled={servings >= 12} onClick={() => setServings(v => Math.min(12, v + 1))}>+</Pressable></div></div>}
    <Card className="panel"><h2>Ингредиенты</h2><ul className="ingredient-list">{ingredientNames.map(i => <li key={i}>{getIngredientAmount(recipe, i, servings)}</li>)}</ul><Button variant="soft" onClick={() => { addShopping(ingredientNames.map(i => getShoppingAmount(recipe, i, servings))); setAdded(true) }}>{added ? 'Добавлено в покупки ✓' : 'Добавить ингредиенты в покупки'}</Button></Card>
    {recipe.steps && <Card className="panel"><h2>Приготовление</h2><ol className="steps-list">{recipe.steps.map((step, index) => <li key={step}><span className="step-number">{index + 1}</span><span>{formatStep(step, recipe, servings)}</span></li>)}</ol></Card>}
    <Button onClick={() => navigate(`menu/${recipe.id}`)}>Добавить в меню</Button>
  </div>
}

export function Roulette({ navigate, recipes, saved }: { navigate: Navigate; recipes: Recipe[]; saved: string[] }) {
  const [category, setCategory] = useState<string>('Ужин')
  const [excluded, setExcluded] = useState('')
  const [result, setResult] = useState<Recipe | null>(null)
  const [empty, setEmpty] = useState(false)
  const [recentIds, setRecentIds] = useLocalStorage<string[]>('spk.roulette.recent', [])
  function choose() {
    const terms = excluded.toLocaleLowerCase('ru').split(',').map(s => s.trim()).filter(Boolean)
    const pool = (saved.length ? recipes.filter(r => saved.includes(r.id)) : recipes).filter(r => r.category === category && !r.ingredients.some(i => terms.some(t => i.toLocaleLowerCase('ru').includes(t))))
    if (!pool.length) { setResult(null); setEmpty(true); return }
    const eligible = pool.filter(r => !recentIds.includes(r.id))
    const candidates = eligible.length ? eligible : pool
    const chosen = candidates[Math.floor(Math.random() * candidates.length)]
    setResult(chosen); setEmpty(false)
    setRecentIds(eligible.length ? [...recentIds.filter(id => pool.some(r => r.id === id)), chosen.id] : [chosen.id])
  }
  return <div className="page-content inner-page"><PageTitle title="Кулинарная рулетка" subtitle={saved.length ? 'Случайный выбор из избранного.' : 'Пусть случай подскажет, что приготовить.'} />
    <Card className="panel stack"><h2>Категория</h2><div className="chip-row">{categories.slice(1).map(c => <Pressable key={c} className={`chip ${category === c ? 'chip--active' : ''}`} aria-pressed={category === c} onClick={() => { setCategory(c); setResult(null); setEmpty(false) }}>{c}</Pressable>)}</div>
    <label className="field-label">Исключить продукты<input value={excluded} onChange={e => setExcluded(e.target.value)} placeholder="Например: грибы, молоко" /><small>Перечислите через запятую</small></label>
    <Button onClick={choose}><Icon name="shuffle" size={18} /> {result ? 'Выбрать ещё раз' : 'Выбрать блюдо'}</Button></Card>
    {empty && <p className="empty-state">Нет подходящих блюд. Измените исключения.</p>}
    {result && <Card key={result.id} className="panel result-enter"><p className="eyebrow">Ваш выбор</p><h2>{result.title}</h2><p>{result.description}</p><Button variant="soft" onClick={() => navigate(`recipe/${result.id}`)}>Открыть рецепт <Icon name="arrow" size={16} /></Button></Card>}
  </div>
}
