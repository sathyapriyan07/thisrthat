import type { CategoryType, Content, ContentType } from '../types/supabase'
import { supabase } from '../lib/supabaseClient'
import {
  discoverMovies,
  fetchMovieCredits,
  fetchMovieDetails,
  fetchPopular,
  tmdbPosterUrl,
  type TmdbMovie,
} from './tmdb'

function toReleaseYear(item: TmdbMovie, type: ContentType) {
  const date = type === 'movie' ? item.release_date : item.first_air_date
  if (!date) return null
  const year = Number(date.slice(0, 4))
  return Number.isFinite(year) ? year : null
}

export async function warmContentCache({ type, pages = 2 }: { type: ContentType; pages?: number }) {
  const all: TmdbMovie[] = []
  for (let page = 1; page <= pages; page++) {
    const data = await fetchPopular(type, page)
    all.push(...data.results)
  }

  return upsertContentFromTmdb(all, type)
}

export async function ensureDiscoverCache(params: { categoryType: CategoryType; tmdbId: number; pages?: number }) {
  const pages = params.pages ?? 2
  const results: TmdbMovie[] = []

  for (let page = 1; page <= pages; page++) {
    if (params.categoryType === 'genre') {
      const data = await discoverMovies({ page, with_genres: params.tmdbId })
      results.push(...data.results)
      continue
    }

    if (params.categoryType === 'actor') {
      const data = await discoverMovies({ page, with_cast: params.tmdbId })
      results.push(...data.results)
      continue
    }

    if (params.categoryType === 'director' || params.categoryType === 'music') {
      const data = await discoverMovies({ page, with_crew: params.tmdbId })
      results.push(...data.results)
      continue
    }

    if (params.categoryType === 'franchise') {
      // Use the collection endpoint separately; handled by the caller.
      break
    }
  }

  const upserted = await upsertContentFromTmdb(results, 'movie')

  if (params.categoryType === 'actor' || params.categoryType === 'director' || params.categoryType === 'music') {
    const tmdbIds = results.slice(0, 25).map((r) => r.id)
    await enrichMovies(tmdbIds, params.categoryType, params.tmdbId)
  }

  return upserted
}

async function upsertContentFromTmdb(items: TmdbMovie[], type: ContentType) {
  const rows = items.map((item) => ({
    tmdb_id: item.id,
    title: (type === 'movie' ? item.title : item.name) ?? item.title,
    type,
    poster_url: tmdbPosterUrl(item.poster_path),
    release_year: toReleaseYear(item, type),
    genre_ids: item.genre_ids,
  }))

  const { data, error } = await supabase
    .from('content')
    .upsert(rows, { onConflict: 'tmdb_id,type' })
    .select('*')

  if (error) throw error
  return data as Content[]
}

async function enrichMovies(tmdbIds: number[], categoryType: Exclude<CategoryType, 'genre' | 'franchise'>, tmdbPersonId: number) {
  const concurrency = 4
  let idx = 0

  async function worker() {
    while (idx < tmdbIds.length) {
      const current = tmdbIds[idx]
      idx++
      try {
        const [credits, details] = await Promise.all([fetchMovieCredits(current), fetchMovieDetails(current)])
        const actorIds = credits.cast
          .slice()
          .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
          .slice(0, 12)
          .map((c) => c.id)

        const director = credits.crew.find((c) => c.job === 'Director')?.id ?? null
        const composer =
          credits.crew.find((c) => c.job === 'Original Music Composer' || c.job === 'Composer')?.id ?? null

        const franchise = details.belongs_to_collection?.id ?? null

        const patch: Partial<Content> = {
          actor_ids: actorIds,
          director_id: director,
          music_director_id: composer,
          franchise_id: franchise,
          updated_at: new Date().toISOString(),
        }

        if (categoryType === 'actor' && !actorIds.includes(tmdbPersonId)) continue
        if (categoryType === 'director' && director !== tmdbPersonId) continue
        if (categoryType === 'music' && composer !== tmdbPersonId) continue

        const { error } = await supabase.from('content').update(patch).eq('tmdb_id', current).eq('type', 'movie')
        if (error) throw error
      } catch {
        // best-effort enrichment; ignore failures
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()))
}
