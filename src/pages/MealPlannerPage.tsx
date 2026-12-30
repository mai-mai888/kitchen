import { useEffect, useMemo, useState, type ChangeEvent } from 'react'
import type { Recipe } from '../data/recipes'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { PageTitle } from './RecipePages'
import { supabase } from '../lib/supabase'
import { normalize } from '../data/catalogFilter'
import { convert, cost, defaults, generate, shops, priceKey, type PlannerSettings, type Stock } from '../data/mealPlanner'

type Props = { recipes: Recipe[]; userId?: string; navigate: (screen: string) => void }
const units = ['г', 'кг', 'мл', 'л', 'шт.', 'зубчик']
const fmt = (n: number) => Number(n.toFixed(2)).toLocaleString('ru-RU')
const readLocal = (key: string): PlannerSettings => {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(key) ?? '{}') } } catch { return { ...defaults } }
}
type CsvPrice = { name: string; unit: string; packagePrice: number; packageAmount: number; packageUnit: string; manufacturer?: string }
function parsePriceCsv(text: string): CsvPrice[] {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter(line => line.trim())
  if (lines.length < 2) throw new Error('CSV пустой')
  const header = lines.shift()!.split(';').map(x => x.trim().toLocaleLowerCase('ru'))
  const col = (names: string[]) => header.findIndex(h => names.includes(h))
  const nameCol = col(['товар', 'product', 'name'])
  const unitCol = col(['единица', 'unit'])
  const priceCol = col(['цена_упаковки', 'цена упаковки', 'цена', 'package_price', 'price'])
  const amountCol = col(['размер_упаковки', 'размер упаковки', 'количество', 'package_amount'])
  const packUnitCol = col(['единица_упаковки', 'единица упаковки', 'package_unit'])
  const makerCol = col(['производитель', 'бренд', 'manufacturer', 'brand'])
  if ([nameCol, unitCol, priceCol, amountCol, packUnitCol].some(i => i < 0)) throw new Error('CSV: требуются товар;единица;цена_упаковки;размер_упаковки;единица_упаковки')
  const merged = new Map<string, CsvPrice>()
  for (const line of lines) {
    const cells = line.split(';').map(x => x.trim().replace(/^"|"$/g, ''))
    const name = cells[nameCol], unit = cells[unitCol], packUnit = cells[packUnitCol]
    const packagePrice = Number(cells[priceCol]?.replace(',', '.'))
    const packageAmount = Number(cells[amountCol]?.replace(',', '.'))
    if (!name || !unit || !packUnit || !Number.isFinite(packagePrice) || packagePrice <= 0 || !Number.isFinite(packageAmount) || packageAmount <= 0) continue
    merged.set(`${normalize(name)}|${normalize(unit)}`, { name, unit, packagePrice, packageAmount, packageUnit: packUnit, manufacturer: makerCol >= 0 ? cells[makerCol] : undefined })
  }
  if (!merged.size) throw new Error('В CSV не найдено ни одной корректной цены')
  return [...merged.values()]
}

export function MealPlannerPage({ recipes, userId, navigate }: Props) {
  const [settings, setSettings] = useState<PlannerSettings>(defaults)
  const [ready, setReady] = useState(false)
  const [status, setStatus] = useState('')
  const [plan, setPlan] = useState<Recipe[]>([])
  const [snapshot, setSnapshot] = useState<PlannerSettings>(defaults)
  const [bought, setBought] = useState<string[]>([])
  const [draft, setDraft] = useState<Stock>({ name: '', amount: 1, unit: 'г' })
  const [edit, setEdit] = useState<number | null>(null)
  const key = `spk.planner.${userId ?? 'guest'}`
  useEffect(() => {
    let active = true
    setReady(false); setPlan([]); setBought([]); setStatus('')
    if (!userId || !supabase) { setSettings(readLocal(key)); setReady(true); return }
    void (async () => {
      try {
        const { data, error } = await supabase!.from('meal_planner_settings').select('settings').eq('user_id', userId).maybeSingle()
        if (!active) return
        if (error) { setSettings(readLocal(key)); setStatus('Не удалось загрузить настройки из Supabase. Проверьте миграцию планировщика; изменения пока сохраняются локально.') }
        else setSettings({ ...defaults, ...(data?.settings ?? {}) })
      } catch {
        if (active) { setSettings(readLocal(key)); setStatus('Supabase недоступен. Используются локальные настройки.') }
      } finally { if (active) setReady(true) }
    })()
    return () => { active = false }
  }, [userId, key])
  useEffect(() => {
    if (!ready) return
    try { localStorage.setItem(key, JSON.stringify(settings)) } catch { /* storage unavailable */ }
    if (!userId || !supabase) return
    const timer = window.setTimeout(() => {
      void supabase!.from('meal_planner_settings').upsert({ user_id: userId, settings, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }).then(({ error }) => { if (error) setStatus('Настройки не сохранены в Supabase: ' + error.message) })
    }, 700)
    return () => window.clearTimeout(timer)
  }, [settings, ready, userId, key])
  const patch = <K extends keyof PlannerSettings>(k: K, v: PlannerSettings[K]) => setSettings(s => ({ ...s, [k]: v }))
  const estimate = useMemo(() => cost(plan, snapshot), [plan, snapshot])
  function generatePlan() {
    if (!Number.isInteger(settings.people) || settings.people < 1 || settings.people > 20 || !Number.isInteger(settings.days) || settings.days < 1 || settings.days > 14 || !Number.isFinite(settings.budget) || settings.budget < 0) { setStatus('Проверьте число людей, дней и бюджет.'); return }
    const result = generate(recipes, settings)
    if (!result) { setStatus('Недостаточно полных рецептов из базы для завтрака, обеда и ужина с такими ограничениями. Проверьте предпочтения или добавьте проверенные рецепты через админку.'); setPlan([]); return }
    setPlan(result); setSnapshot({ ...settings, prices: { ...settings.prices }, priceEntries: { ...(settings.priceEntries ?? {}) } }); setBought([])
    const e = cost(result, settings)
    setStatus(e.unknown.length ? 'Меню составлено. Для расчёта бюджета укажите цены недостающих продуктов ниже.' : e.total > settings.budget ? 'Бюджет превышен. Увеличьте бюджет, сократите число дней или пересоставьте меню.' : 'Меню составлено в пределах указанного бюджета.')
  }
  function saveStock() {
    if (!draft.name.trim() || !Number.isFinite(draft.amount) || draft.amount <= 0) return
    const item = { ...draft, name: draft.name.trim() }
    patch('pantry', edit === null ? [...settings.pantry, item] : settings.pantry.map((p, i) => i === edit ? item : p))
    setDraft({ name: '', amount: 1, unit: 'г' }); setEdit(null)
  }
  function setManualPrice(itemKey: string, value: number) {
    const k = priceKey(snapshot.shop, itemKey, snapshot.region)
    const entries = { ...(settings.priceEntries ?? {}) }; const prices = { ...settings.prices }
    if (Number.isFinite(value) && value > 0) {
      prices[k] = value
      entries[k] = { pricePerUnit: value, updatedAt: new Date().toISOString(), source: 'manual', store: snapshot.shop, region: snapshot.region }
    } else { delete prices[k]; delete entries[k] }
    setSettings(s => ({ ...s, prices, priceEntries: entries }))
    setSnapshot(s => ({ ...s, prices, priceEntries: entries }))
  }
  function setPackagePrice(itemKey: string, amount: number, unit: string, price: number) {
    const base = convert(amount, unit)
    const item = estimate.items.find(x => x.key === itemKey)
    if (!base || !item || base[1] !== item.unit || !Number.isFinite(price) || price <= 0) return false
    const k = priceKey(snapshot.shop, itemKey, snapshot.region)
    const entry = { pricePerUnit: price / base[0], packagePrice: price, packageAmount: base[0], packageUnit: base[1], updatedAt: new Date().toISOString(), source: 'manual' as const, store: snapshot.shop, region: snapshot.region }
    const update = (s: PlannerSettings) => ({ ...s, prices: { ...s.prices, [k]: entry.pricePerUnit }, priceEntries: { ...s.priceEntries, [k]: entry } })
    setSettings(update); setSnapshot(update)
    return true
  }
  async function importCsv(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const rows = parsePriceCsv(await file.text())
      const base = plan.length ? requirementsForPlan(plan, snapshot.people, snapshot.pantry) : []
      const entries = { ...(settings.priceEntries ?? {}) }; const prices = { ...settings.prices }; let imported = 0; const now = new Date().toISOString()
      for (const row of rows) {
        const target = base.find(item => normalize(item.name) === normalize(row.name) && normalize(item.unit) === normalize(row.unit))
        if (!target) continue
        const k = priceKey(settings.shop, target.key, settings.region)
        const quantityBase = (amount: number, unit: string): [number, string] | null => {
          const u = normalize(unit)
          if (['г', 'гр'].includes(u)) return [amount, 'г']
          if (u === 'кг') return [amount * 1000, 'г']
          if (u === 'мл') return [amount, 'мл']
          if (u === 'л') return [amount * 1000, 'мл']
          if (['шт', 'шт.', 'штука', 'штуки'].includes(u)) return [amount, 'шт']
          if (['зубчик', 'зубчика', 'зубчиков'].includes(u)) return [amount, 'зубчик']
          return null
        }
        const needUnit = quantityBase(1, row.unit)
        const packageBase = quantityBase(row.packageAmount, row.packageUnit)
        if (!needUnit || !packageBase || needUnit[1] !== normalize(target.unit)) continue
        entries[k] = { pricePerUnit: row.packagePrice / packageBase[0], packagePrice: row.packagePrice, packageAmount: packageBase[0], packageUnit: packageBase[1], manufacturer: row.manufacturer, updatedAt: now, source: 'import', store: settings.shop, region: settings.region }
        prices[k] = row.packagePrice / row.packageAmount
        imported++
      }
      if (!imported) setStatus('Нет строк, точно совпадающих с товарами и единицами текущего меню; цены не изменены.')
      else {
        const next = { ...settings, prices, priceEntries: entries }
        setSettings(next); setSnapshot(s => ({ ...s, prices, priceEntries: entries }))
        setStatus(`Импортировано строк с ценами: ${imported}. Данные CSV не верифицируются; источник и регион должны быть разрешёнными и соответствовать выбранному магазину.`)
      }
    } catch (e) { setStatus(e instanceof Error ? e.message : 'Не удалось прочитать CSV.') }
    event.target.value = ''
  }
  const selectedPriceDate = Object.values(settings.priceEntries ?? {}).filter(p => p.store === settings.shop && p.region === settings.region).map(p => p.updatedAt).sort().at(-1) ?? null
  if (!ready) return <div className="page-content">Загружаем настройки…</div>
  return <div className="page-content inner-page planner-page"><PageTitle title="Планировщик питания" subtitle="Меню и покупки с учётом запасов и бюджета." />
    <Card className="panel"><h2>Параметры</h2><div className="planner-grid">
      <label className="field-label">Людей<input type="number" min="1" max="20" value={settings.people} onChange={e => patch('people', Number(e.target.value))} /></label>
      <label className="field-label">Бюджет, ₽<input type="number" min="0" value={settings.budget} onChange={e => patch('budget', Number(e.target.value))} /></label>
      <label className="field-label">Дней<input type="number" min="1" max="14" value={settings.days} onChange={e => patch('days', Number(e.target.value))} /></label>
      <label className="field-label">Магазин<select value={settings.shop} onChange={e => patch('shop', e.target.value)}>{shops.map(x => <option key={x}>{x}</option>)}</select></label>
      <label className="field-label">Регион / город<input value={settings.region} onChange={e => patch('region', e.target.value)} placeholder="Например, Екатеринбург" /></label>
    </div><p className="muted">Официальные автоматические цены не подключены. Данные вводятся вручную или импортируются из предоставленного CSV.</p></Card>
    <Card className="panel"><h2>Предпочтения</h2><p className="muted">Необязательно. Перечисляйте через запятую.</p>
      <label className="field-label">Любимые блюда и продукты<input value={settings.favorites} onChange={e => patch('favorites', e.target.value)} /></label>
      <label className="field-label">Кухни мира<input value={settings.cuisines} onChange={e => patch('cuisines', e.target.value)} /></label>
      <label className="field-label">Тип питания<select value={settings.diet} onChange={e => patch('diet', e.target.value)}>{['Обычное','Вегетарианское','Веганское'].map(x => <option key={x}>{x}</option>)}</select></label>
      <label className="field-label">Нелюбимые продукты<input value={settings.avoid} onChange={e => patch('avoid', e.target.value)} /></label>
      <label className="field-label">Исключить блюда<input value={settings.excludedDishes} onChange={e => patch('excludedDishes', e.target.value)} /></label>
      <label className="field-label">Строго исключить продукты и аллергены<input value={settings.strict} onChange={e => patch('strict', e.target.value)} /><small>При строгих исключениях рецепты с нерасшифрованными составными продуктами не используются. Проверяйте этикетки: база не содержит данных о следах аллергенов.</small></label>
    </Card>
    <Card className="panel"><h2>Что есть дома?</h2><div className="planner-grid"><label className="field-label">Продукт<input list="planner-products" value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} /><datalist id="planner-products">{['Картофель','Яйца','Куриное филе','Рис','Макароны','Молоко','Морковь','Лук','Мука','Растительное масло'].map(n => <option key={n} value={n} />)}</datalist></label><label className="field-label">Количество<input type="number" min="0.01" step="any" value={draft.amount} onChange={e => setDraft({ ...draft, amount: Number(e.target.value) })} /></label><label className="field-label">Единица<select value={draft.unit} onChange={e => setDraft({ ...draft, unit: e.target.value })}>{units.map(u => <option key={u}>{u}</option>)}</select></label></div>
      <Button variant="soft" onClick={saveStock}>{edit === null ? 'Добавить продукт' : 'Сохранить продукт'}</Button>
      {settings.pantry.map((p, i) => <div className="line-row" key={i}><span>{p.name} — {fmt(p.amount)} {p.unit}</span><button className="inline-link" onClick={() => { setEdit(i); setDraft(p) }}>Изменить</button><button className="inline-link" onClick={() => { patch('pantry', settings.pantry.filter((_, j) => i !== j)); setEdit(null) }}>Удалить</button></div>)}
    </Card>
    <Card className="panel"><h2>Цены</h2><label className="field-label">Импорт CSV<input type="file" accept=".csv,text/csv" onChange={e => void importCsv(e)} /><small>Разделитель — точка с запятой. Обязательные столбцы: товар;единица;цена_упаковки;размер_упаковки;единица_упаковки. Опционально: производитель. Совпадение проверяется точно по названию и базовой единице.</small></label><p className="muted">Магазин: {settings.shop} · регион: {settings.region || 'не указан'} · последняя дата импорта/ввода: {selectedPriceDate ? new Date(selectedPriceDate).toLocaleString('ru-RU') : 'нет'}.</p>
      {plan.length > 0 && estimate.items.filter(x => x.buy > 0).map(x => { const k = priceKey(snapshot.shop, x.key, snapshot.region); const entry = snapshot.priceEntries?.[k]; const price = snapshot.prices[k] ?? 0; return <div className="planner-meal" key={x.key}><strong>{x.name}: нужно {fmt(x.need)} {x.unit}, дома {fmt(x.have)} {x.unit}, к покупке {fmt(x.buy)} {x.unit}</strong>
        <PackageEditor key={`${k}-${entry?.updatedAt ?? 'empty'}`} unit={x.unit} amount={entry?.packageAmount} packageUnit={entry?.packageUnit} price={entry?.packagePrice} onSave={(amount, unit, price) => { if (!setPackagePrice(x.key, amount, unit, price)) setStatus('Проверьте размер, цену и единицу упаковки: они должны соответствовать продукту.') }} />
        {entry?.packageAmount && entry.packageUnit ? <p>{x.packageCount} уп. × {fmt(entry.packageAmount)} {entry.packageUnit} · {entry.manufacturer || 'без указания бренда'} · {entry.source === 'import' ? 'CSV' : 'вручную'} · {new Date(entry.updatedAt).toLocaleString('ru-RU')}</p> : <label className="field-label">Или оценка за 1 {x.unit}, ₽<input type="number" min="0" step="any" value={price || ''} onChange={e => setManualPrice(x.key, Number(e.target.value))} /></label>}
        <span>{x.cost > 0 ? `Стоимость покупки: ${fmt(x.cost)} ₽` : 'Цена неизвестна'}</span></div> })}
    </Card>
    <Card className="panel"><h2>Проверьте параметры</h2><p>{settings.people} чел. · {settings.days} дн. · {fmt(settings.budget)} ₽ · {settings.shop}{settings.region && ` · ${settings.region}`} · {settings.diet}</p><Button onClick={generatePlan}>Составить меню</Button>{status && <p role="status" className="muted">{status}</p>}</Card>
    {plan.length > 0 && <><h2>Меню</h2>{Array.from({ length: snapshot.days }, (_, day) => <Card className="panel" key={day}><h2>День {day + 1}</h2>{plan.slice(day * 3, day * 3 + 3).map((r, i) => <details className="planner-meal" key={`${r.id}-${i}`}><summary>{['Завтрак','Обед','Ужин'][i]}: {r.title} · {r.minutes} мин</summary><ul>{r.ingredientAmounts?.map(x => <li key={x.name}>{x.name}: {fmt((x.amount ?? 0) * snapshot.people / (r.servings ?? 1))} {x.unit}</li>)}</ul><ol>{r.steps?.map((s, j) => <li key={j}>{s}</li>)}</ol><Button variant="soft" onClick={() => navigate(`recipe/${r.id}`)}>Открыть рецепт</Button></details>)}</Card>)}
      <Card className="panel"><h2>Покупки и бюджет</h2><p className="muted">Цены получены только из ручного ввода/импорта, не подтверждены магазинами. Затраты по упаковкам округляются вверх; pantry вычитается до расчёта покупки.</p>
        {estimate.unknown.length ? <p>Итог неполный: неизвестная цена для {estimate.unknown.length} позиций. Известная часть: {fmt(estimate.total)} ₽.</p> : <p>Итого: {fmt(estimate.total)} ₽ · на человека: {fmt(estimate.total / snapshot.people)} ₽ · в день: {fmt(estimate.total / snapshot.days)} ₽ · {estimate.total <= snapshot.budget ? 'остаток' : 'превышение'}: {fmt(Math.abs(snapshot.budget - estimate.total))} ₽</p>}
        {estimate.items.filter(x => x.buy > 0).map(x => <label className={`line-row ${bought.includes(x.key) ? 'done' : ''}`} key={x.key}><input type="checkbox" checked={bought.includes(x.key)} onChange={() => setBought(old => old.includes(x.key) ? old.filter(y => y !== x.key) : [...old, x.key])} />{x.name}: купить {fmt(x.buy)} {x.unit} {x.packageCount ? `(${x.packageCount} упаковок)` : ''}{x.cost > 0 ? ` · ${fmt(x.cost)} ₽` : ' · цена не указана'}</label>)}
      </Card></>}
  </div>
}

function PackageEditor({ unit, amount, packageUnit, price, onSave }: { unit: string; amount?: number; packageUnit?: string; price?: number; onSave: (amount: number, unit: string, price: number) => void }) {
  const [size, setSize] = useState(amount ?? 1)
  const [sizeUnit, setSizeUnit] = useState(packageUnit ?? unit)
  const [packPrice, setPackPrice] = useState(price ?? 0)
  return <div className="planner-grid"><label className="field-label">Размер упаковки<input type="number" min="0.001" step="any" value={size} onChange={e => setSize(Number(e.target.value))} /></label><label className="field-label">Единица упаковки<select value={sizeUnit} onChange={e => setSizeUnit(e.target.value)}>{units.map(u => <option key={u}>{u}</option>)}</select></label><label className="field-label">Цена упаковки, ₽<input type="number" min="0" step="any" value={packPrice || ''} onChange={e => setPackPrice(Number(e.target.value))} /></label><Button variant="soft" onClick={() => onSave(size, sizeUnit, packPrice)}>Сохранить упаковку</Button></div>
}

function requirementsForPlan(recipes: Recipe[], people: number, pantry: Stock[]) {
  return cost(recipes, { ...defaults, people, pantry, prices: {} }).items
}
