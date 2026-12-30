import { createClient } from '@supabase/supabase-js'
import type { Recipe } from '../data/recipes'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabaseConfigured = Boolean(url && anonKey)
export const supabase = supabaseConfigured ? createClient(url!, anonKey!, {
  auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true },
}) : null

type RecipeRow = {
  id: string
  title: string
  description: string
  image_path: string | null
  category_id: string | null
  minutes: number
  servings: number
  ingredients: { name: string; amount?: string; unit?: string }[]
  steps: string[]
  origin: string
  recipe_categories?: { name: string } | null
}

export function mapRecipeRow(row: RecipeRow): Recipe {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: (row.recipe_categories?.name || 'Ужин') as Recipe['category'],
    minutes: row.minutes,
    origin: row.origin,
    servings: row.servings,
    ingredients: (row.ingredients ?? []).map(item => item.name),
    ingredientAmounts: (row.ingredients ?? []).map(item => ({ name: item.name, amount: Number(item.amount) || null, unit: item.unit ?? '' })),
    steps: row.steps ?? [],
    image: row.image_path ? (/^https:\/\//i.test(row.image_path) ? row.image_path : supabase?.storage.from('recipe-photos').getPublicUrl(row.image_path).data.publicUrl) : undefined,
    imageAlt: row.title,
  }
}
export type { RecipeRow }
