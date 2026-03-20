import { supabase } from '../lib/supabaseClient'
import type { Category, CategoryType, ContentType } from '../types/supabase'
import { fetchGenres, searchCollection, searchPerson, tmdbPosterUrl } from './tmdb'

export async function syncGenresToSupabase(contentType: ContentType) {
  const genres = await fetchGenres(contentType)
  const rows = genres.map((g) => ({ type: 'genre' as const, name: g.name, tmdb_id: g.id }))
  const { data, error } = await supabase.from('categories').upsert(rows, { onConflict: 'type,tmdb_id' }).select('*')
  if (error) throw error
  return data as Category[]
}

export async function listCategories(categoryType: CategoryType) {
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('type', categoryType)
    .order('name', { ascending: true })
    .limit(500)
  if (error) throw error
  return (data ?? []) as Category[]
}

export async function upsertCategory(args: { type: CategoryType; name: string; tmdbId: number | null }) {
  const { data, error } = await supabase
    .from('categories')
    .upsert({ type: args.type, name: args.name, tmdb_id: args.tmdbId }, { onConflict: 'type,tmdb_id' })
    .select('*')
    .single()
  if (error) throw error
  return data as Category
}

export async function searchCategoryTmdb(args: { type: Exclude<CategoryType, 'genre'>; query: string }) {
  const q = args.query.trim()
  if (!q) return []

  if (args.type === 'franchise') {
    const res = await searchCollection(q)
    return res.results.map((c) => ({
      tmdbId: c.id,
      name: c.name,
      imageUrl: tmdbPosterUrl(c.poster_path),
      hint: null as string | null,
    }))
  }

  const res = await searchPerson(q)
  return res.results.map((p) => ({
    tmdbId: p.id,
    name: p.name,
    imageUrl: tmdbPosterUrl(p.profile_path),
    hint: p.known_for_department ?? null,
  }))
}

