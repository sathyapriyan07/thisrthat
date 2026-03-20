import React from 'react'
import { useQuery } from '@tanstack/react-query'
import { Crown } from 'lucide-react'
import { useAuth } from '../components/auth/AuthProvider'
import { CategoryPicker } from '../components/game/CategoryPicker'
import { fetchRankings } from '../services/rankflixApi'
import type { Category, CategoryType, ContentType } from '../types/supabase'
import { cn } from '../lib/cn'

export function RankingsPage() {
  const { user } = useAuth()
  const userId = user!.id

  const [contentType, setContentType] = React.useState<ContentType>('movie')
  const [categoryType, setCategoryType] = React.useState<CategoryType>('genre')
  const [category, setCategory] = React.useState<Category | null>(null)
  const [personal, setPersonal] = React.useState(true)

  const rankingsQuery = useQuery({
    queryKey: ['rankings', userId, contentType, categoryType, category?.id ?? null, personal],
    queryFn: () =>
      fetchRankings({
        userId,
        contentType,
        categoryType,
        categoryId: category?.id ?? null,
        personal,
        limit: 100,
      }),
    staleTime: 10_000,
  })

  const top3 = (rankingsQuery.data ?? []).slice(0, 3)
  const rest = (rankingsQuery.data ?? []).slice(3)

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <h1 className="text-lg font-semibold">Rankings</h1>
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

      {rankingsQuery.isPending ? (
        <div className="glass rounded-3xl p-6 text-sm text-white/70">Loading rankings…</div>
      ) : rankingsQuery.isError ? (
        <div className="glass rounded-3xl p-6 text-sm text-red-200">
          {rankingsQuery.error instanceof Error ? rankingsQuery.error.message : 'Failed to load rankings'}
        </div>
      ) : rankingsQuery.data?.length ? (
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-3">
            {top3.map((r, idx) => (
              <div key={r.id} className="glass overflow-hidden rounded-3xl">
                <div className="relative aspect-[2/3] w-full">
                  {r.content.poster_url ? (
                    <img
                      src={r.content.poster_url}
                      alt={r.content.title}
                      className="h-full w-full object-cover"
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center bg-white/5 text-sm text-white/60">No poster</div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/5 to-transparent" />
                  <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-black/55 px-3 py-1 text-xs ring-1 ring-white/10">
                    <Crown className="h-3.5 w-3.5 text-amber-200" />
                    #{idx + 1}
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 p-4">
                    <div className="text-xs text-white/60">{r.content.release_year ?? '—'}</div>
                    <div className="mt-1 line-clamp-2 text-base font-semibold leading-tight">{r.content.title}</div>
                    <div className="mt-1 text-xs text-white/60">
                      ELO <span className="font-mono">{Math.round(r.elo_score)}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="glass overflow-hidden rounded-3xl">
            <div className="border-b border-white/10 px-5 py-4 text-sm font-semibold text-white/85">Full list</div>
            <div className="divide-y divide-white/10">
              {rest.map((r, idx) => (
                <div key={r.id} className="flex items-center gap-4 px-5 py-4">
                  <div className="w-10 text-sm text-white/60">#{idx + 4}</div>
                  <div className="h-12 w-9 overflow-hidden rounded-xl bg-white/5 ring-1 ring-white/10">
                    {r.content.poster_url ? (
                      <img
                        src={r.content.poster_url}
                        alt=""
                        className="h-full w-full object-cover"
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm">{r.content.title}</div>
                    <div className="text-xs text-white/55">{r.content.release_year ?? '—'}</div>
                  </div>
                  <div className="text-right text-xs text-white/60">
                    ELO <span className="font-mono text-white/85">{Math.round(r.elo_score)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="glass rounded-3xl p-6 text-sm text-white/70">
          No rankings yet. Go to Play and start voting.
        </div>
      )}
    </div>
  )
}
