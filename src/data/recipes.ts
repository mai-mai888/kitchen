export type RecipeIngredient = { name: string; amount: number | null; unit: string; shoppingAmount?: string }
export type Recipe = {
  id: string
  title: string
  category: 'Завтрак' | 'Обед' | 'Ужин' | 'Десерт'
  minutes: number
  ingredients: string[]
  description: string
  origin?: string
  image?: string
  imageAlt?: string
  servings?: number
  ingredientAmounts?: RecipeIngredient[]
  steps?: string[]
}

export const recipes: Recipe[] = [
  {
    id: 'syrniki', title: 'Сырники', category: 'Завтрак', minutes: 30,
    description: 'Нежные творожные сырники с золотистой корочкой — подавайте со сметаной или ягодами.',
    image: '/syrniki.jpg', imageAlt: 'Сырники с ягодами на тарелке', servings: 2,
    ingredients: ['Творог', 'Яйцо', 'Сахар', 'Мука', 'Ванильный сахар', 'Растительное масло'],
    ingredientAmounts: [
      { name: 'Творог', amount: 300, unit: 'г', shoppingAmount: '300 г' },
      { name: 'Яйцо', amount: 1, unit: 'шт.', shoppingAmount: '1 шт.' },
      { name: 'Сахар', amount: 25, unit: 'г', shoppingAmount: '25 г' },
      { name: 'Мука', amount: 50, unit: 'г', shoppingAmount: '50 г' },
      { name: 'Ванильный сахар', amount: 5, unit: 'г', shoppingAmount: '5 г' },
      { name: 'Растительное масло', amount: 15, unit: 'мл', shoppingAmount: '15 мл' },
    ],
    steps: ['Разомните творог вилкой и смешайте с яйцом, сахаром и ванильным сахаром.', 'Добавьте муку и перемешайте до мягкого теста. Сформируйте небольшие шайбочки и слегка обваляйте в муке.', 'Разогрейте масло на среднем огне. Обжаривайте сырники по 3–4 минуты с каждой стороны до золотистой корочки.', 'Подавайте тёплыми со сметаной, мёдом или ягодами.'],
  },
  {
    id: 'chicken-cream-pasta', title: 'Паста с курицей в сливочном соусе', category: 'Ужин', minutes: 35,
    description: 'Сытная паста с нежной курицей в мягком сливочном соусе и тёртым сыром.',
    image: '/chicken-cream-pasta.jpg', imageAlt: 'Паста с курицей и сливочным соусом', servings: 2,
    ingredients: ['Паста', 'Куриное филе', 'Сливки', 'Пармезан', 'Чеснок', 'Оливковое масло'],
    ingredientAmounts: [
      { name: 'Паста', amount: 180, unit: 'г', shoppingAmount: '180 г' },
      { name: 'Куриное филе', amount: 250, unit: 'г', shoppingAmount: '250 г' },
      { name: 'Сливки', amount: 200, unit: 'мл', shoppingAmount: '200 мл' },
      { name: 'Пармезан', amount: 40, unit: 'г', shoppingAmount: '40 г' },
      { name: 'Чеснок', amount: 1, unit: 'зубчика', shoppingAmount: '1 зубчик' },
      { name: 'Оливковое масло', amount: 15, unit: 'мл', shoppingAmount: '15 мл' },
    ],
    steps: ['Отварите пасту в подсоленной воде до состояния аль денте. Сохраните немного воды от варки.', 'Нарежьте куриное филе небольшими кусочками. Обжарьте на оливковом масле до готовности, добавьте измельчённый чеснок.', 'Влейте сливки, добавьте тёртый пармезан и прогрейте соус на небольшом огне до лёгкого загустения.', 'Переложите пасту в соус и перемешайте. При необходимости добавьте немного воды от варки. Подавайте сразу.'],
  },
]

export function getIngredientAmount(recipe: Recipe, name: string, servings: number) {
  const item = recipe.ingredientAmounts?.find(i => i.name === name)
  if (!item) return name
  if (item.amount === null) return `${item.name} — по вкусу`
  const scaled = item.amount * servings / (recipe.servings ?? servings)
  const amount = Number.isInteger(scaled) ? String(scaled) : String(Number(scaled.toFixed(1)))
  return `${item.name} — ${amount} ${item.unit}`
}
export function getShoppingAmount(recipe: Recipe, name: string, servings: number) {
  const item = recipe.ingredientAmounts?.find(i => i.name === name)
  if (!item) return name
  if (item.amount === null) return `${name} — по вкусу`
  const amount = item.amount * servings / (recipe.servings ?? servings)
  return `${name} — ${Number.isInteger(amount) ? amount : Number(amount.toFixed(1))} ${item.unit}`
}
export function formatStep(step: string, recipe: Recipe, servings: number) {
  if (!recipe.ingredientAmounts?.length || !recipe.servings) return step
  let formatted = step
  for (const item of recipe.ingredientAmounts) {
    if (item.amount === null) continue
    const base = item.amount
    const scaled = base * servings / recipe.servings
    const formattedAmount = Number.isInteger(scaled) ? String(scaled) : String(Number(scaled.toFixed(1)))
    const regex = new RegExp(`(?<![\\p{L}\\p{N}])${base}(?![\\p{L}\\p{N}])`, 'gu')
    formatted = formatted.replace(regex, formattedAmount)
  }
  return formatted
}
