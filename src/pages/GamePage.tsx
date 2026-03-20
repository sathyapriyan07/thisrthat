import React from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { CategoryPicker } from '../components/game/CategoryPicker'
import { ThisVsThatArena } from '../components/game/ThisVsThatArena'
import { useAuth } from '../components/auth/AuthProvider'
import type { Category, CategoryType, ContentType } from '../types/supabase'
import { ensureDiscoverCache, warmContentCache } from '../services/contentCache'
import { getNextPair, recordVote, type Matchup } from '../services/rankflixApi'
import { cn } from '../lib/cn'
import { bumpStreak } from '../lib/streak'

export function GamePage() {
  const { user } = useAuth()
  const userId = user!.id

  const [contentType, setContentType] = React.useState<ContentType>('movie')
  const [categoryType, setCategoryType] = React.useState<CategoryType>('genre')
  const [category, setCategory] = React.useState<Category | null>(null)
  const [personal, setPersonal] = React.useState(true)

  const warmQuery = useQuery({
    queryKey: ['tmdb-warm', contentType],
    queryFn: () => warmContentCache({ type: contentType, pages: 2 }),
    staleTime: 6 * 60_000,
  })

  const discoverQuery = useQuery({
    queryKey: ['tmdb-discover', categoryType, category?.tmdb_id],
    queryFn: async () => {
      if (!category?.tmdb_id) return null
      if (categoryType === 'franchise') return null
      if (contentType === 'series' && categoryType !== 'genre') return null
      return await ensureDiscoverCache({ categoryType, tmdbId: category.tmdb_id, pages: 2 })
    },
    enabled: Boolean(category?.tmdb_id),
    staleTime: 10 * 60_000,
  })

  const matchupQuery = useQuery({
    queryKey: ['matchup', userId, contentType, categoryType, category?.id ?? null, personal],
    queryFn: () =>
      getNextPair({
        userId,
        contentType,
        categoryType,
        category,
        personal,
      }),
    enabled: !warmQuery.isPending,
    staleTime: 0,
  })

  const voteMutation = useMutation({
    mutationFn: async ({ matchup, winner }: { matchup: Matchup; winner: 'a' | 'b' }) => {
      return await recordVote({
        userId,
        categoryType,
        categoryId: category?.id ?? null,
        personal,
        contentA: matchup.a,
        contentB: matchup.b,
        winner,
      })
    },
    onSuccess: async () => {
      await matchupQuery.refetch()
    },
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <h1 className="text-lg font-semibold">This vs That</h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPersonal(true)}
            className={cn(
              'rounded-full px-4 py-2 text-sm ring-1 ring-white/10 transition',
              personal ? 'bg-white/10 text-white' : 'text-white/70 hover:bg-white/10 hover:text-white',
            )}
          >
            Personal
          </button>
          <button
            type="button"
            onClick={() => setPersonal(false)}
            className={cn(
              'rounded-full px-4 py-2 text-sm ring-1 ring-white/10 transition',
              !personal ? 'bg-white/10 text-white' : 'text-white/70 hover:bg-white/10 hover:text-white',
            )}
          >
            Global
          </button>
        </div>
      </div>

      <CategoryPicker
        contentType={contentType}
        onContentTypeChange={(t) => {
          setContentType(t)
          setCategory(null)
        }}
        categoryType={categoryType}
        onCategoryTypeChange={setCategoryType}
        category={category}
        onCategoryChange={setCategory}
      />

      {warmQuery.isPending ? (
        <div className="glass rounded-3xl p-6 text-sm text-white/70">Syncing popular titles from TMDB…</div>
      ) : warmQuery.isError ? (
        <div className="glass rounded-3xl p-6 text-sm text-red-200">
          Failed to warm TMDB cache: {warmQuery.error instanceof Error ? warmQuery.error.message : 'Unknown error'}
          <div className="mt-2 text-xs text-white/60">
            If TMDB is blocked in your browser/network, deploy `supabase/functions/tmdb` and keep `VITE_TMDB_VIA_SUPABASE=1`.
          </div>
        </div>
      ) : null}

      {discoverQuery.isFetching ? (
        <div className="text-xs text-white/60">Fetching more titles for this category…</div>
      ) : null}

      {matchupQuery.data ? (
        <ThisVsThatArena
          matchup={matchupQuery.data}
          disabled={voteMutation.isPending}
          onPick={(winner) => {
            const matchup = matchupQuery.data
            bumpStreak()
            void voteMutation.mutateAsync({ matchup, winner })
          }}
        />
      ) : matchupQuery.isPending ? (
        <div className="glass rounded-3xl p-6 text-sm text-white/70">Loading matchup…</div>
      ) : matchupQuery.isError ? (
        <div className="glass rounded-3xl p-6 text-sm text-red-200">
          {matchupQuery.error instanceof Error ? matchupQuery.error.message : 'Failed to load matchup'}
          <div className="mt-2 text-xs text-white/60">
            If this is your first run, make sure you applied `supabase/schema.sql` in your Supabase project.
          </div>
        </div>
      ) : (
        <div className="glass rounded-3xl p-6 text-sm text-white/70">Pick a category to begin.</div>
      )}
    </div>
  )
}
