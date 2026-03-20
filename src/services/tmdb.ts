import { supabase } from '../lib/supabaseClient'
import type { ContentType } from '../types/supabase'

const baseUrl = 'https://api.themoviedb.org/3'

const directApiKey = import.meta.env.VITE_TMDB_API_KEY as string | undefined
const viaSupabase = (import.meta.env.VITE_TMDB_VIA_SUPABASE as string | undefined) !== '0'

type TmdbPaged<T> = {
  page: number
  results: T[]
  total_pages: number
  total_results: number
}

export type TmdbGenre = { id: number; name: string }

export type TmdbMovie = {
  id: number
  title: string
  name?: string
  poster_path: string | null
  release_date?: string
  first_air_date?: string
  genre_ids: number[]
}

export type TmdbPerson = { id: number; name: string; profile_path: string | null; known_for_department?: string }
export type TmdbCollection = { id: number; name: string; poster_path: string | null }

function tmdbPosterUrl(posterPath: string | null, size: 'w342' | 'w500' | 'original' = 'w500') {
  if (!posterPath) return null
  return `https://image.tmdb.org/t/p/${size}${posterPath}`
}

export { tmdbPosterUrl }

async function tmdbGetJson<T>(path: string, params?: Record<string, string | number | boolean | undefined>) {
  if (viaSupabase) {
    try {
      const { data, error } = await supabase.functions.invoke('tmdb', {
        body: { path, params },
      })
      if (!error) return data as T
    } catch {
      // fall through to direct
    }
  }

  if (!directApiKey) {
    throw new Error(
      'TMDB is not configured. Set VITE_TMDB_API_KEY, or deploy the Supabase Edge Function proxy and keep VITE_TMDB_VIA_SUPABASE=1.',
    )
  }

  const url = new URL(`${baseUrl}${path}`)
  url.searchParams.set('api_key', directApiKey)
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined) continue
      url.searchParams.set(key, String(value))
    }
  }

  const res = await fetch(url.toString())
  if (!res.ok) throw new Error(`TMDB error ${res.status}`)
  return (await res.json()) as T
}

export async function fetchPopular(type: ContentType, page = 1) {
  const endpoint = type === 'movie' ? '/movie/popular' : '/tv/popular'
  return await tmdbGetJson<TmdbPaged<TmdbMovie>>(endpoint, { page })
}

export async function fetchGenres(type: ContentType) {
  const endpoint = type === 'movie' ? '/genre/movie/list' : '/genre/tv/list'
  const json = await tmdbGetJson<{ genres: TmdbGenre[] }>(endpoint)
  return json.genres
}

export async function searchPerson(query: string, page = 1) {
  return await tmdbGetJson<TmdbPaged<TmdbPerson>>('/search/person', { query, page, include_adult: false })
}

export async function searchCollection(query: string, page = 1) {
  return await tmdbGetJson<TmdbPaged<TmdbCollection>>('/search/collection', { query, page, include_adult: false })
}

export async function discoverMovies(params: {
  page?: number
  with_genres?: number
  with_cast?: number
  with_crew?: number
  with_people?: number
}) {
  return await tmdbGetJson<TmdbPaged<TmdbMovie>>('/discover/movie', {
    sort_by: 'popularity.desc',
    include_adult: false,
    include_video: false,
    language: 'en-US',
    page: params.page ?? 1,
    with_genres: params.with_genres,
    with_cast: params.with_cast,
    with_crew: params.with_crew,
    with_people: params.with_people,
  })
}

export async function fetchMovieCredits(tmdbId: number) {
  return await tmdbGetJson<{
    id: number
    cast: { id: number; name: string; order: number }[]
    crew: { id: number; name: string; job: string; department: string }[]
  }>(`/movie/${tmdbId}/credits`)
}

export async function fetchMovieDetails(tmdbId: number) {
  return await tmdbGetJson<{ id: number; belongs_to_collection: { id: number; name: string } | null }>(`/movie/${tmdbId}`)
}

export async function fetchCollection(tmdbId: number) {
  return await tmdbGetJson<{ id: number; name: string; parts: TmdbMovie[] }>(`/collection/${tmdbId}`)
}

