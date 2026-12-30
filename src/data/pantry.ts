import { recipes, type Recipe } from './recipes'

export const pantryGroups = [
  { title: 'Овощи и зелень', products: ['Томаты', 'Огурец', 'Тыква', 'Лук', 'Авокадо', 'Базилик', 'Лимон', 'Шампиньоны', 'Чеснок'] },
  { title: 'Крупы и выпечка', products: ['Паста', 'Рис', 'Овсяные хлопья', 'Хлеб', 'Мука'] },
  { title: 'Молочные и яйца', products: ['Молоко', 'Сливки', 'Творог', 'Яйцо', 'Фета', 'Пармезан', 'Масло', 'Куриное филе'] },
  { title: 'Фрукты и прочее', products: ['Ягоды', 'Яблоки', 'Мёд', 'Шоколад', 'Какао', 'Корица', 'Оливки', 'Оливковое масло', 'Овощной бульон', 'Сахар', 'Ванильный сахар', 'Растительное масло'] },
] as const

const aliases: Record<string, string> = {
  'помидор': 'томаты', 'помидоры': 'томаты', 'томат': 'томаты', 'огурцы': 'огурец',
  'яйца': 'яйцо', 'грибы': 'шампиньоны', 'гриб': 'шампиньоны', 'грибов': 'шампиньоны',
  'шампиньон': 'шампиньоны', 'яблоко': 'яблоки', 'ягода': 'ягоды', 'макароны': 'паста',
  'овсянка': 'овсяные хлопья', 'овсяные хлопья': 'овсяные хлопья', 'луковица': 'лук',
}
export function normalizeProduct(value: string) {
  const normalized = value.trim().toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/\s+/g, ' ')
  return aliases[normalized] ?? normalized
}
export type PantryMatch = { recipe: Recipe; present: string[]; missing: string[] }
export function matchRecipes(available: string[], excluded: string[]): PantryMatch[] {
  const have = new Set(available.map(normalizeProduct).filter(Boolean))
  const avoid = new Set(excluded.map(normalizeProduct).filter(Boolean))
  return recipes.flatMap(recipe => {
    if (recipe.ingredients.some(i => avoid.has(normalizeProduct(i)))) return []
    const present = recipe.ingredients.filter(i => have.has(normalizeProduct(i)))
    if (!present.length) return []
    const missing = recipe.ingredients.filter(i => !have.has(normalizeProduct(i)))
    return [{ recipe, present, missing }]
  }).sort((a, b) => a.missing.length - b.missing.length || b.present.length - a.present.length || a.recipe.minutes - b.recipe.minutes)
}
