import type { Recipe } from './recipes'
import { normalize } from './catalogFilter'

export type Stock = { name: string; amount: number; unit: string }
export type PriceEntry = {
  pricePerUnit: number
  updatedAt: string
  source: 'manual' | 'import'
  package?: string
  packagePrice?: number
  packageAmount?: number
  packageUnit?: string
  manufacturer?: string
  store?: string
  region?: string
}
export type PlannerSettings = { people: number; budget: number; days: number; shop: string; region: string; diet: string; favorites: string; cuisines: string; avoid: string; excludedDishes: string; strict: string; pantry: Stock[]; prices: Record<string, number>; priceEntries?: Record<string, PriceEntry> }
export const defaults: PlannerSettings = { people: 2, budget: 5000, days: 3, shop: 'Пятёрочка', region: '', diet: 'Обычное', favorites: '', cuisines: '', avoid: '', excludedDishes: '', strict: '', pantry: [], prices: {}, priceEntries: {} }
export const shops = ['Пятёрочка', 'Магнит', 'Перекрёсток', 'Лента', 'Ашан', 'Монетка']
const units: Record<string, [string, number]> = { 'г': ['г', 1], 'гр': ['г', 1], 'кг': ['г', 1000], 'мл': ['мл', 1], 'л': ['мл', 1000], 'шт': ['шт', 1], 'штука': ['шт', 1], 'шт.': ['шт', 1], 'зубчик': ['зубчик', 1], 'зубчика': ['зубчик', 1], 'зубчиков': ['зубчик', 1] }
export function convert(amount: number, unit: string): [number, string] | null { const u = units[normalize(unit)]; return u && Number.isFinite(amount) && amount > 0 ? [amount * u[1], u[0]] : null }
const keyOf = (name: string, unit: string) => `${normalize(name)}|${unit}`
export const terms = (s: string) => s.split(',').map(normalize).filter(Boolean)
// Conservative list: processed products have unknown sub-ingredients and cannot be
// certified free of allergens from the current flat recipe schema.
const simple = /^(картофель|морковь|лук|репчатый лук|свёкла|свекла|рис|гречка|гречневая крупа|вода|соль|сахар|яблоки|яблоко|бананы|банан|огурцы|огурец|томаты|помидоры|капуста|чеснок|перец|яйца|яйцо|куриное филе|говядина|свинина|баранина|рыба|молоко|сливочное масло|растительное масло|мука|овсяные хлопья|лимон|зелёный лук)$/
export function complete(r: Recipe) { return !!r.servings && r.servings > 0 && !!r.steps?.length && !!r.ingredientAmounts?.length && r.ingredientAmounts.length === r.ingredients.length && r.ingredientAmounts.every(i => i.name.trim() && i.amount !== null && !!convert(i.amount, i.unit)) }
export function allowed(r: Recipe, s: PlannerSettings) {
  if (!complete(r)) return false
  if (terms(s.excludedDishes).some(t => normalize(r.title).includes(t))) return false
  const bans = [...terms(s.strict), ...terms(s.avoid)]
  if (bans.some(t => r.ingredients.some(i => normalize(i).includes(t)) || normalize(r.title).includes(t))) return false
  if (terms(s.strict).length && r.ingredients.some(i => !simple.test(normalize(i)))) return false
  if (s.diet !== 'Обычное') {
    if (r.ingredients.some(i => !simple.test(normalize(i)))) return false
    const meat = /куриц|курин|говядин|свинин|баранин|рыб|кревет|мяс|бекон|фарш/
    if (r.ingredients.some(i => meat.test(normalize(i)))) return false
    if (s.diet === 'Веганское' && r.ingredients.some(i => /яйц|молоко|масло сливочное|сливочн/.test(normalize(i)))) return false
  }
  return true
}
export function requirements(recipes: Recipe[], people: number, pantry: Stock[]) {
  const stock = new Map<string, number>()
  for (const p of pantry) { const c = convert(p.amount, p.unit); if (c) { const k = keyOf(p.name, c[1]); stock.set(k, (stock.get(k) ?? 0) + c[0]) } }
  const needs = new Map<string, { key: string; name: string; unit: string; need: number; have: number; buy: number }>()
  for (const r of recipes) for (const i of r.ingredientAmounts ?? []) {
    if (!i.amount || !r.servings) continue
    const c = convert(i.amount * people / r.servings, i.unit); if (!c) continue
    const k = keyOf(i.name, c[1]); const entry = needs.get(k) ?? { key: k, name: i.name, unit: c[1], need: 0, have: stock.get(k) ?? 0, buy: 0 }
    entry.need += c[0]; needs.set(k, entry)
  }
  return [...needs.values()].map(x => ({ ...x, have: Math.min(x.have, x.need), buy: Math.max(0, x.need - x.have) }))
}
export const priceKey = (shop: string, key: string, region = '') => `${normalize(shop)}|${normalize(region)}|${key}`
export function cost(recipes: Recipe[], s: PlannerSettings) {
  const items = requirements(recipes, s.people, s.pantry)
  const itemCosts = items.map(item => {
    const k = priceKey(s.shop, item.key, s.region)
    const entry = s.priceEntries?.[k]
    const packageAmount = entry?.packageAmount && entry.packageUnit
      ? convert(entry.packageAmount, entry.packageUnit)
      : null
    const packageMatches = packageAmount?.[1] === item.unit && (entry?.packagePrice ?? 0) > 0
    const packageCount = packageMatches && item.buy > 0 ? Math.ceil(item.buy / packageAmount![0]) : 0
    const price = packageMatches ? packageCount * entry!.packagePrice! : item.buy * (s.prices[k] || 0)
    return { ...item, packageCount, cost: price, priced: item.buy === 0 || price > 0 }
  })
  const unknown = itemCosts.filter(x => x.buy > 0 && !x.priced)
  const total = itemCosts.reduce((sum, x) => sum + x.cost, 0)
  return { items: itemCosts, unknown, total }
}
export function generate(recipes: Recipe[], s: PlannerSettings, random = Math.random): Recipe[] | null {
  const valid = recipes.filter(r => allowed(r, s)); const groups = ['Завтрак', 'Обед', 'Ужин'].map(c => valid.filter(r => r.category === c))
  if (groups.some(g => !g.length)) return null
  const fav = terms(s.favorites); const cuisines = terms(s.cuisines)
  let best: Recipe[] | null = null; let bestScore = -Infinity
  for (let attempt = 0; attempt < 40; attempt++) {
    const result: Recipe[] = []; const used = new Set<string>()
    for (let d = 0; d < s.days; d++) for (const group of groups) {
      const choices = group.filter(r => !used.has(r.id)); const pool = choices.length ? choices : group.filter(r => r.id !== result.at(-3)?.id)
      const candidates = pool.length ? pool : group
      const scored = candidates.map(r => {
        const text = normalize(`${r.title} ${r.ingredients.join(' ')}`)
        const shared = requirements([r], s.people, s.pantry).reduce((n, x) => n + (x.have > 0 ? 1 : 0), 0)
        const overlap = requirements([...result, r], s.people, s.pantry).length - requirements(result, s.people, s.pantry).length
        return { r, score: random() * 3 + fav.filter(f => text.includes(f)).length * 2 + cuisines.filter(c => normalize(r.origin ?? '').includes(c)).length * 2 + shared - overlap * .3 - r.minutes / 120 }
      }).sort((a,b) => b.score - a.score)
      const chosen = scored[0].r; result.push(chosen); used.add(chosen.id)
    }
    const estimate = cost(result, s)
    const score = new Set(result.map(r => r.id)).size * 5 - estimate.unknown.length * 100 - Math.max(0, estimate.total - s.budget) - estimate.total * .01 + random()
    if (score > bestScore) { best = result; bestScore = score }
  }
  return best
}
