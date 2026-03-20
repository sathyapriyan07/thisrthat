export type ContentType = 'movie' | 'series'
export type CategoryType = 'actor' | 'director' | 'genre' | 'music' | 'franchise'

export type Profile = {
  id: string
  name: string | null
  avatar_url: string | null
  created_at: string
}

export type Category = {
  id: string
  type: CategoryType
  name: string
  tmdb_id: number | null
  created_at: string
}

export type Content = {
  id: string
  tmdb_id: number
  title: string
  type: ContentType
  poster_url: string | null
  release_year: number | null
  genre_ids: number[] | null
  actor_ids: number[] | null
  director_id: number | null
  music_director_id: number | null
  franchise_id: number | null
  created_at: string
  updated_at: string
}

export type Ranking = {
  id: string
  user_id: string
  content_id: string
  category_type: CategoryType
  category_id: string | null
  category_scope_id: string
  elo_score: number
  updated_at: string
}

export type Vote = {
  id: string
  user_id: string
  content_a: string
  content_b: string
  winner: string
  category_type: CategoryType
  category_id: string | null
  category_scope_id: string
  created_at: string
}
