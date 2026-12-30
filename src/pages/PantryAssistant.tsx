import { useMemo, useState } from 'react'
import { pantryGroups, normalizeProduct, matchRecipes } from '../data/pantry'
import { categories, PageTitle, RecipeRow, type Navigate } from './RecipePages'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Icon } from '../components/Icon'
import { Pressable } from '../components/Pressable'

type Props = { available: string[]; setAvailable: (items: string[]) => void; excluded: string[]; setExcluded: (items: string[]) => void; customProducts: string[]; setCustomProducts: (items: string[]) => void; saved: string[]; toggleSave: (id: string) => void; navigate: Navigate }

export function PantryAssistant({ available, setAvailable, excluded, setExcluded, customProducts, setCustomProducts, saved, toggleSave, navigate }: Props) {
  const [query, setQuery] = useState('')
  const [custom, setCustom] = useState('')
  const [mode, setMode] = useState<'have' | 'exclude'>('have')
  const [category, setCategory] = useState<string>('Все')
  const [time, setTime] = useState('any')
  const [showPicker, setShowPicker] = useState(true)
  const selected = mode === 'have' ? available : excluded
  const setSelected = mode === 'have' ? setAvailable : setExcluded
  const matches = useMemo(() => matchRecipes(available, excluded).filter(m => (category === 'Все' || m.recipe.category === category) && (time === 'any' || m.recipe.minutes <= Number(time))), [available, excluded, category, time])
  const normalizedQuery = normalizeProduct(query)
  const groups = [...pantryGroups.map(g => ({ title: g.title, products: [...g.products] })), { title: 'Свои продукты', products: customProducts }]
  const allProducts = groups.flatMap(g => g.products)
  const toggle = (product: string) => {
    const key = normalizeProduct(product)
    const contains = selected.some(p => normalizeProduct(p) === key)
    setSelected(contains ? selected.filter(p => normalizeProduct(p) !== key) : [...selected, product])
    if (!contains) {
      const other = mode === 'have' ? excluded : available
      const setOther = mode === 'have' ? setExcluded : setAvailable
      setOther(other.filter(p => normalizeProduct(p) !== key))
    }
  }
  const addCustom = () => {
    const product = custom.trim().replace(/\s+/g, ' ')
    if (!product) return
    const existing = allProducts.find(p => normalizeProduct(p) === normalizeProduct(product))
    if (!existing) setCustomProducts([...customProducts, product])
    const value = existing ?? product
    if (!selected.some(p => normalizeProduct(p) === normalizeProduct(value))) toggle(value)
    setCustom('')
  }
  return <div className="page-content inner-page pantry-page">
    <PageTitle title="Кухонный помощник" subtitle="Отметьте продукты — подберём блюда из того, что есть дома." />
    <Card className="panel pantry-panel">
      <div className="section-heading"><h2>Ваши продукты</h2><span className="small-label">{available.length} выбрано</span></div>
      <div className="chip-row" aria-label="Режим выбора"><Pressable className={`chip ${mode === 'have' ? 'chip--active' : ''}`} aria-pressed={mode === 'have'} onClick={() => { setMode('have'); setShowPicker(true) }}>Есть дома</Pressable><Pressable className={`chip ${mode === 'exclude' ? 'chip--active' : ''}`} aria-pressed={mode === 'exclude'} onClick={() => { setMode('exclude'); setShowPicker(true) }}>Исключить</Pressable></div>
      {mode === 'exclude' && <p className="muted">Рецепты с этими продуктами не будут показаны.</p>}
      {selected.length > 0 && <div className="chip-row selected-products">{selected.map(p => <Pressable key={p} className="chip chip--active" aria-label={`Убрать ${p}`} onClick={() => toggle(p)}>{p} ×</Pressable>)}</div>}
      <button className="inline-link picker-heading" type="button" aria-expanded={showPicker} onClick={() => setShowPicker(!showPicker)}>{showPicker ? 'Свернуть выбор продуктов' : 'Развернуть выбор продуктов'} {showPicker ? '−' : '+'}</button>
      {showPicker && <>
        <label className="search-field"><Icon name="search" size={18} /><input aria-label="Поиск продуктов" placeholder="Найти продукт" value={query} onChange={e => setQuery(e.target.value)} /></label>
        <div className="pantry-groups">{groups.map(group => {
          const products = group.products.filter(p => !normalizedQuery || normalizeProduct(p).includes(normalizedQuery) || p.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru')))
          return products.length > 0 && <div className="pantry-group" key={group.title}><h3>{group.title}</h3><div className="chip-row">{products.map(p => {
            const checked = selected.some(s => normalizeProduct(s) === normalizeProduct(p))
            return <Pressable key={p} className={`chip ${checked ? 'chip--active' : ''}`} aria-pressed={checked} onClick={() => toggle(p)}>{checked && <Icon name="check" size={14} />}{p}</Pressable>
          })}</div></div>
        })}</div>
        {normalizedQuery && !allProducts.some(p => normalizeProduct(p).includes(normalizedQuery) || p.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru'))) && <p className="muted">Продукт не найден. Можно добавить свой ниже.</p>}
        <form className="inline-form" onSubmit={e => { e.preventDefault(); addCustom() }}><label className="search-field"><input aria-label="Свой продукт" placeholder="Свой продукт" value={custom} onChange={e => setCustom(e.target.value)} /></label><Button variant="soft" type="submit" disabled={!custom.trim()}>Добавить</Button></form>
      </>}
    </Card>
    <section className="stack" aria-labelledby="matches-title">
      <div className="section-heading"><h2 id="matches-title">Подходящие блюда</h2><span className="small-label">{matches.length} найдено</span></div>
      <div className="chip-row" aria-label="Тип блюда">{categories.map(c => <Pressable key={c} className={`chip ${category === c ? 'chip--active' : ''}`} aria-pressed={category === c} onClick={() => setCategory(c)}>{c}</Pressable>)}</div>
      <label className="field-label">Время приготовления<select value={time} onChange={e => setTime(e.target.value)}><option value="any">Любое время</option><option value="15">До 15 минут</option><option value="30">До 30 минут</option><option value="45">До 45 минут</option></select></label>
      {!available.length ? <p className="empty-state">Выберите хотя бы один продукт, чтобы увидеть подходящие рецепты.</p> : !matches.length ? <p className="empty-state">Нет совпадений. Попробуйте изменить продукты или фильтры.</p> : matches.map(({ recipe, present, missing }) => <div className="stack pantry-result" key={recipe.id}>
        <RecipeRow recipe={recipe} saved={saved.includes(recipe.id)} onSave={() => toggleSave(recipe.id)} navigate={navigate} />
        <p className="match-info">Есть: {present.join(', ')}. {missing.length ? `Не хватает: ${missing.join(', ')}.` : 'Все ингредиенты на месте!'}</p>
      </div>)}
    </section>
  </div>
}
