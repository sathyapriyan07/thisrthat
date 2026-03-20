import { supabase } from '../lib/supabaseClient'
import { updateElo } from '../lib/elo'
import { GLOBAL_SCOPE_USER_ID } from '../lib/constants'
import type { Category, CategoryType, Content, ContentType, Ranking } from '../types/supabase'

export type MatchupItem = {
  content: Pick<Content, 'id' | 'title' | 'poster_url' | 'release_year' | 'type' | 'tmdb_id'>
  elo: number
}

export type Matchup = { a: MatchupItem; b: MatchupItem }

function isRpcMissing(err: unknown) {
  const msg = err instanceof Error ? err.message : String(err)
  return msg.includes('could not find the function') || msg.includes('PGRST202') || msg.includes('404')
}

function isUnauthorized(err: unknown) {
  const msg = err instanceof Error ? err.message : String(err)
  return msg.toLowerCase().includes('not authorized') || msg.includes('401') || msg.includes('403')
}

export async function getNextPair(args: {
  userId: string
  contentType: ContentType
  category: Category | null
  categoryType: CategoryType
  personal: boolean
}): Promise<Matchup> {
  try {
    const { data, error } = await supabase.rpc('get_next_pair', {
      p_user_id: args.userId,
      p_content_type: args.contentType,
      p_category_type: args.categoryType,
      p_category_id: args.category?.id ?? null,
      p_personal: args.personal,
    })
    if (error) throw error
    return data as Matchup
  } catch (err) {
    if (isUnauthorized(err)) throw err
    if (isRpcMissing(err)) return await getNextPairFallback(args)
    return await getNextPairFallback(args)
  }
}

export async function recordVote(args: {
  userId: string
  categoryType: CategoryType
  categoryId: string | null
  personal: boolean
  contentA: MatchupItem
  contentB: MatchupItem
  winner: 'a' | 'b'
}) {
  try {
    const { data, error } = await supabase.rpc('record_vote', {
      p_user_id: args.userId,
      p_content_a: args.contentA.content.id,
      p_content_b: args.contentB.content.id,
      p_winner: args.winner === 'a' ? args.contentA.content.id : args.contentB.content.id,
      p_category_type: args.categoryType,
      p_category_id: args.categoryId,
      p_personal: args.personal,
    })
    if (error) throw error
    return data as { updated_a: number; updated_b: number; k_factor: number }
  } catch (err) {
    if (isUnauthorized(err)) throw err
    if (isRpcMissing(err)) return await recordVoteFallback(args)
    return await recordVoteFallback(args)
  }
}

export async function fetchRankings(args: {
  userId: string
  categoryType: CategoryType
  categoryId: string | null
  contentType: ContentType
  personal: boolean
  limit?: number
}) {
  const scopeUserId = args.personal ? args.userId : GLOBAL_SCOPE_USER_ID
  const scopeCategoryId = args.categoryId ?? GLOBAL_SCOPE_USER_ID
  const query = supabase
    .from('rankings')
    .select(
      'id,user_id,content_id,category_type,category_id,category_scope_id,elo_score,updated_at,content:content_id(id,title,poster_url,release_year,type,tmdb_id)',
    )
    .eq('category_type', args.categoryType)
    .eq('user_id', scopeUserId)
    .eq('category_scope_id', scopeCategoryId)
    .eq('content.type', args.contentType)
    .order('elo_score', { ascending: false })
    .limit(args.limit ?? 100)

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as unknown as Array<
    Ranking & {
      content: Pick<Content, 'id' | 'title' | 'poster_url' | 'release_year' | 'type' | 'tmdb_id'>
    }
  >
}

async function getNextPairFallback(args: {
  userId: string
  contentType: ContentType
  category: Category | null
  categoryType: CategoryType
  personal: boolean
}): Promise<Matchup> {
  const pool = await fetchCandidatePool(args)
  if (pool.length < 2) throw new Error('Not enough content in this category yet. Try syncing more from TMDB.')

  const a = pool[Math.floor(Math.random() * pool.length)]
  const sample = Array.from({ length: Math.min(24, pool.length) }, () => pool[Math.floor(Math.random() * pool.length)])
  const b =
    sample
      .filter((x) => x.content.id !== a.content.id)
      .sort((x, y) => Math.abs(x.elo - a.elo) - Math.abs(y.elo - a.elo))[0] ?? pool.find((x) => x.content.id !== a.content.id)!

  return { a, b }
}

async function fetchCandidatePool(args: {
  userId: string
  contentType: ContentType
  category: Category | null
  categoryType: CategoryType
  personal: boolean
}) {
  let contentQuery = supabase
    .from('content')
    .select('id,title,poster_url,release_year,type,tmdb_id')
    .eq('type', args.contentType)
    .limit(400)

  const tmdbId = args.category?.tmdb_id ?? null

  if (args.categoryType === 'genre' && tmdbId) {
    contentQuery = contentQuery.contains('genre_ids', [tmdbId])
  } else if (args.categoryType === 'actor' && tmdbId) {
    contentQuery = contentQuery.contains('actor_ids', [tmdbId])
  } else if (args.categoryType === 'director' && tmdbId) {
    contentQuery = contentQuery.eq('director_id', tmdbId)
  } else if (args.categoryType === 'music' && tmdbId) {
    contentQuery = contentQuery.eq('music_director_id', tmdbId)
  } else if (args.categoryType === 'franchise' && tmdbId) {
    contentQuery = contentQuery.eq('franchise_id', tmdbId)
  }

  const { data: content, error: contentError } = await contentQuery
  if (contentError) throw contentError
  const items = (content ?? []) as Array<Pick<Content, 'id' | 'title' | 'poster_url' | 'release_year' | 'type' | 'tmdb_id'>>

  const scopeUserId = args.personal ? args.userId : GLOBAL_SCOPE_USER_ID
  const scopeCategoryId = args.category?.id ?? GLOBAL_SCOPE_USER_ID
  let rankingQuery = supabase
    .from('rankings')
    .select('content_id,elo_score')
    .eq('category_type', args.categoryType)
    .eq('user_id', scopeUserId)
    .eq('category_scope_id', scopeCategoryId)

  const { data: ranks, error: rankError } = await rankingQuery
  if (rankError) throw rankError
  const ratingMap = new Map<string, number>((ranks ?? []).map((r) => [r.content_id as string, (r.elo_score as number) ?? 1000]))

  return items.map((c) => ({ content: c, elo: ratingMap.get(c.id) ?? 1000 }))
}

async function recordVoteFallback(args: {
  userId: string
  categoryType: CategoryType
  categoryId: string | null
  personal: boolean
  contentA: MatchupItem
  contentB: MatchupItem
  winner: 'a' | 'b'
}) {
  const { error: voteError } = await supabase.from('votes').insert({
    user_id: args.userId,
    content_a: args.contentA.content.id,
    content_b: args.contentB.content.id,
    winner: args.winner === 'a' ? args.contentA.content.id : args.contentB.content.id,
    category_type: args.categoryType,
    category_id: args.categoryId,
    category_scope_id: args.categoryId ?? GLOBAL_SCOPE_USER_ID,
  })
  if (voteError) throw voteError

  const { count } = await supabase
    .from('votes')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', args.userId)
    .eq('category_type', args.categoryType)
    .eq('category_id', args.categoryId)

  const kFactor = (count ?? 0) < 30 ? 32 : 16
  const elo = updateElo({ ratingA: args.contentA.elo, ratingB: args.contentB.elo, winner: args.winner, kFactor })

  const scopeUserId = args.personal ? args.userId : GLOBAL_SCOPE_USER_ID
  const scopeCategoryId = args.categoryId ?? GLOBAL_SCOPE_USER_ID
  const base = {
    user_id: scopeUserId,
    category_type: args.categoryType,
    category_id: args.categoryId,
    category_scope_id: scopeCategoryId,
    updated_at: new Date().toISOString(),
  }

  const { error: upsertError } = await supabase.from('rankings').upsert(
    [
      { ...base, content_id: args.contentA.content.id, elo_score: elo.newA },
      { ...base, content_id: args.contentB.content.id, elo_score: elo.newB },
    ],
    { onConflict: 'user_id,content_id,category_type,category_scope_id' },
  )
  if (upsertError) throw upsertError

  return { updated_a: elo.newA, updated_b: elo.newB, k_factor: kFactor }
}
