import { useState } from 'react'
import type { Recipe } from '../data/recipes'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Icon } from '../components/Icon'
import { Pressable } from '../components/Pressable'
import { PageTitle, RecipeRow, type Navigate } from './RecipePages'

export const days = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const fullDays = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье']
export type Plan = Record<number, string[]>
export type ShoppingItem = { id: string; text: string; done: boolean }

export function WeekMenu({ plan, add, remove, navigate, initialRecipe, recipes }: { plan: Plan; add: (day: number, id: string) => void; remove: (day: number, id: string) => void; navigate: Navigate; initialRecipe?: string; recipes: Recipe[] }) {
  const [day, setDay] = useState(0)
  const [choice, setChoice] = useState(initialRecipe ?? '')
  return <div className="page-content inner-page"><PageTitle title="Меню на неделю" subtitle="Спланируйте вкусные дни." />
    <div className="days-row" aria-label="Дни недели">{days.map((d, i) => <Pressable key={d} className={`chip ${day === i ? 'chip--active' : ''}`} aria-pressed={day === i} onClick={() => setDay(i)}>{d}</Pressable>)}</div>
    <Card className="panel stack"><h2>{fullDays[day]}</h2>
      {(plan[day] ?? []).length === 0 && <p className="muted">Пока нет запланированных блюд.</p>}
      {(plan[day] ?? []).map(id => { const recipe = recipes.find(r => r.id === id); return recipe && <div className="line-row" key={id}><Pressable className="inline-link" onClick={() => navigate(`recipe/${id}`)}>{recipe.title}</Pressable><Button variant="outline" onClick={() => remove(day, id)}>Убрать</Button></div> })}
      <label className="field-label">Добавить блюдо<select value={choice} onChange={e => setChoice(e.target.value)}><option value="">Выберите рецепт</option>{recipes.map(r => <option key={r.id} value={r.id}>{r.title}</option>)}</select></label>
      <Button disabled={!choice || (plan[day] ?? []).includes(choice)} onClick={() => { add(day, choice); setChoice('') }}>Добавить в день</Button>
    </Card>
  </div>
}

export function ShoppingList({ items, setItems }: { items: ShoppingItem[]; setItems: (items: ShoppingItem[]) => void }) {
  const [draft, setDraft] = useState('')
  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!draft.trim()) return
    setItems([...items, { id: crypto.randomUUID(), text: draft.trim(), done: false }]); setDraft('')
  }
  return <div className="stack"><form className="inline-form" onSubmit={submit}><label className="search-field"><Icon name="basket" size={18} /><input aria-label="Продукт" placeholder="Добавить продукт" value={draft} onChange={e => setDraft(e.target.value)} /></label><Button type="submit" disabled={!draft.trim()}>Добавить</Button></form>
    {!items.length && <p className="muted">Список пока пуст.</p>}
    {items.map(item => <div className="line-row" key={item.id}><label className={`check-label ${item.done ? 'done' : ''}`}><input type="checkbox" checked={item.done} onChange={() => setItems(items.map(i => i.id === item.id ? { ...i, done: !i.done } : i))} />{item.text}</label><Pressable className="inline-link" aria-label={`Удалить ${item.text}`} onClick={() => setItems(items.filter(i => i.id !== item.id))}>Удалить</Pressable></div>)}
  </div>
}

export function Book({ saved, toggleSave, navigate, items, setItems, notes, setNotes, recipes }: { saved: string[]; toggleSave: (id: string) => void; navigate: Navigate; items: ShoppingItem[]; setItems: (items: ShoppingItem[]) => void; notes: string; setNotes: (notes: string) => void; recipes: Recipe[] }) {
  const [section, setSection] = useState('Избранное')
  const sections = ['Избранное', 'Покупки', 'Заметки', 'Настройки']
  return <div className="page-content inner-page"><PageTitle title="Моя книга" subtitle="Всё важное для вашей кухни." />
    <div className="chip-row">{sections.map(s => <Pressable key={s} className={`chip ${section === s ? 'chip--active' : ''}`} aria-pressed={section === s} onClick={() => setSection(s)}>{s}</Pressable>)}</div>
    {section === 'Избранное' && <div className="stack">{!saved.length && <p className="empty-state">Сохраните понравившийся рецепт в каталоге.</p>}{recipes.filter(r => saved.includes(r.id)).map(r => <RecipeRow key={r.id} recipe={r} saved onSave={() => toggleSave(r.id)} navigate={navigate} />)}<Button variant="soft" onClick={() => navigate('recipes')}>Каталог рецептов</Button></div>}
    {section === 'Покупки' && <Card className="panel"><h2>Список покупок</h2><ShoppingList items={items} setItems={setItems} /></Card>}
    {section === 'Заметки' && <Card className="panel"><label className="field-label">Личные заметки<textarea rows={6} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Запишите свои идеи…" /></label><p className="muted">Сохраняется автоматически на этом устройстве.</p></Card>}
  </div>
}
