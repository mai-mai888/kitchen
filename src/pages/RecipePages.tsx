import { useState } from 'react'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { recipes as demoRecipes, type Recipe, getIngredientAmount, formatStep, getShoppingAmount } from '../data/recipes'
import { Icon } from '../components/Icon'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { ToggleButton } from '../components/ToggleButton'
import { Pressable } from '../components/Pressable'

export type Navigate = (screen: string) => void
export const categories = ['Завтрак', 'Обед', 'Ужин', 'Десерт'] as const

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

const categoryArt: Record<string, string> = {
  'салаты': 'salads', 'салат': 'salads', 'супы': 'soups', 'суп': 'soups',
  'десерты': 'desserts', 'десерт': 'desserts', 'домашние торты': 'cakes', 'торты': 'cakes',
  'сыры': 'cheese', 'сыр': 'cheese', 'горячие блюда': 'mains', 'горячее': 'mains',
  'обед': 'lunch', 'ужин': 'dinner', 'выпечка': 'baking', 'завтрак': 'breakfast',
}
function categoryIllustration(name: string) {
  const key = name.trim().toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/\s+/g, ' ')
  return `${import.meta.env.BASE_URL}category-art/${categoryArt[key] ?? 'default'}.svg`
}

function CatalogPhoto({ src, className }: { src?: string; className: string }) {
  const [failedSrc, setFailedSrc] = useState<string>()
  return <span className={className}>{src && failedSrc !== src
    ? <img src={src} alt="" loading="lazy" onError={() => setFailedSrc(src)} />
    : <span className="category-placeholder"><Icon name="recipes" size={34} /></span>}</span>
}

export function Catalog(props: RecipeActions & { recipes?: Recipe[]; categoryRecipes?: Recipe[]; loading?: boolean; categoryKey?: string }) {
  const [query, setQuery] = useState('')
  const [time, setTime] = useState('any')
  const source = props.recipes ?? demoRecipes
  // Only categories represented by published recipes are offered.
  const categorySource = props.categoryRecipes ?? source
  const groups = new Map<string, Recipe[]>()
  for (const recipe of categorySource) {
    const name = recipe.category?.trim()
    if (!name) continue
    const key = name.toLocaleLowerCase('ru').replace(/ё/g, 'е')
    groups.set(key, [...(groups.get(key) ?? []), recipe])
  }
  const selected = props.categoryKey ? groups.get(props.categoryKey) : undefined
  const categoryName = selected?.[0].category
  const searching = !!query.trim() || time !== 'any'
  const filtered = (props.categoryKey ? selected ?? [] : source).filter(r =>
    (time === 'any' || r.minutes <= Number(time)) &&
    `${r.title} ${r.ingredients.join(' ')}`.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru')))
  return <div className="page-content inner-page catalog-page">
    {props.categoryKey && <Button variant="outline" onClick={() => props.navigate('recipes')}>← Все категории</Button>}
    <PageTitle title={props.categoryKey ? categoryName ?? 'Категория не найдена' : 'Каталог рецептов'} subtitle={props.categoryKey ? 'Рецепты этой категории.' : 'Выберите категорию или найдите блюдо.'} />
    <label className="search-field"><Icon name="search" size={19} /><input aria-label="Поиск блюда или продукта" placeholder="Поиск блюда или продукта" value={query} onChange={e => setQuery(e.target.value)} /></label>
    {(!props.categoryKey && !searching) ? <>
      <div className="section-heading"><h2>Категории</h2></div>
      <div className="category-grid">{Array.from(groups.entries()).map(([key, rows]) => {
        return <Pressable key={key} className="category-card" onClick={() => props.navigate(`recipes/${encodeURIComponent(key)}`)}>
          <span className="category-cover"><img src={categoryIllustration(rows[0].category)} alt="" loading="lazy" /></span>
          <span className="category-caption"><strong>{rows[0].category}</strong><Icon name="arrow" size={17} /></span>
        </Pressable>
      })}</div>
      {!groups.size && !props.loading && <p className="empty-state">Пока нет категорий с рецептами.</p>}
    </> : <>
      <label className="field-label">Время приготовления<select value={time} onChange={e => setTime(e.target.value)}><option value="any">Любое время</option><option value="20">До 20 минут</option><option value="30">До 30 минут</option><option value="45">До 45 минут</option></select></label>
      <div className="section-heading"><h2>Рецепты</h2><span className="small-label">{filtered.length} найдено</span></div>
      <div className="catalog-recipe-grid">{filtered.map(r => <Card key={r.id} className="catalog-recipe-card" interactive>
        <Pressable className="catalog-recipe-main" onClick={() => props.navigate(`recipe/${r.id}`)}>
          <CatalogPhoto src={r.image} className="catalog-recipe-photo" />
          <span className="catalog-recipe-info"><strong>{r.title}</strong><span className="recipe-meta"><Icon name="clock" size={15} /> {r.minutes} мин</span></span>
        </Pressable>
        <ToggleButton checked={props.saved.includes(r.id)} label={`${props.saved.includes(r.id) ? 'Убрать' : 'Сохранить'}: ${r.title}`} onChange={() => props.toggleSave(r.id)}><Icon name="heart" size={20} /></ToggleButton>
      </Card>)}</div>
      {!filtered.length && !props.loading && <p className="empty-state">Ничего не найдено. Попробуйте другой поиск или фильтр.</p>}
    </>}
    {props.loading && <p className="muted">Загружаем опубликованные рецепты…</p>}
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
