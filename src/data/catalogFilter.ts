export const removedTitles = ['Паста с томатами и базиликом', 'Овсянка с ягодами', 'Тост с авокадо и яйцом', 'Крем-суп из тыквы', 'Салат по-гречески', 'Ризотто с грибами', 'Яблочный крамбл', 'Шоколадный мусс']
export const normalize = (s: string) => s.toLocaleLowerCase('ru').replace(/ё/g, 'е').trim().replace(/\s+/g, ' ')
const removed = new Set(removedTitles.map(normalize))
export const isRemoved = (title: string) => removed.has(normalize(title))
