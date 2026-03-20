import { useQuery } from '@tanstack/react-query'
import { Flame, PieChart, TrendingUp } from 'lucide-react'
import type React from 'react'
import { useAuth } from '../components/auth/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { readStreak, resetStreak } from '../lib/streak'

type WinnerMeta = {
  genre_ids: number[] | null
  actor_ids: number[] | null
  director_id: number | null
}

export function StatsPage() {
  const { user } = useAuth()
  const userId = user!.id

  const totalVotesQuery = useQuery({
    queryKey: ['stats-total-votes', userId],
    queryFn: async () => {
      const { count, error } = await supabase.from('votes').select('*', { count: 'exact', head: true }).eq('user_id', userId)
      if (error) throw error
      return count ?? 0
    },
    staleTime: 10_000,
  })

  const insightsQuery = useQuery({
    queryKey: ['stats-insights', userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('votes')
        .select('winner,content:winner(genre_ids,actor_ids,director_id)')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(800)

      if (error) throw error

      const genreCount = new Map<number, number>()
      const actorCount = new Map<number, number>()
      const directorCount = new Map<number, number>()

      for (const row of data ?? []) {
        const meta = (row as unknown as { content: WinnerMeta | null }).content
        for (const gid of meta?.genre_ids ?? []) genreCount.set(gid, (genreCount.get(gid) ?? 0) + 1)
        for (const aid of meta?.actor_ids ?? []) actorCount.set(aid, (actorCount.get(aid) ?? 0) + 1)
        if (meta?.director_id) directorCount.set(meta.director_id, (directorCount.get(meta.director_id) ?? 0) + 1)
      }

      function top(map: Map<number, number>) {
        let best: { id: number; count: number } | null = null
        for (const [id, count] of map.entries()) {
          if (!best || count > best.count) best = { id, count }
        }
        return best
      }

      return {
        topGenre: top(genreCount),
        topActor: top(actorCount),
        topDirector: top(directorCount),
      }
    },
    staleTime: 15_000,
  })

  const streak = readStreak()

  const taste = buildTasteProfile({
    topGenreCount: insightsQuery.data?.topGenre?.count ?? 0,
    totalVotes: totalVotesQuery.data ?? 0,
  })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Stats & Insights</h1>
        <button
          type="button"
          onClick={() => resetStreak()}
          className="rounded-full bg-white/10 px-4 py-2 text-sm text-white/80 hover:bg-white/15"
        >
          Reset streak
        </button>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <StatCard icon={<TrendingUp className="h-4 w-4" />} label="Total votes" value={`${totalVotesQuery.data ?? '—'}`} />
        <StatCard icon={<Flame className="h-4 w-4" />} label="Session streak" value={`${streak.count}`} />
        <StatCard icon={<PieChart className="h-4 w-4" />} label="Taste signal" value={taste.label} />
      </div>

      <div className="glass rounded-3xl p-6">
        <h2 className="text-sm font-semibold text-white/85">Taste profile</h2>
        <p className="mt-2 text-sm text-white/70">{taste.blurb}</p>
        <div className="mt-4 text-xs text-white/55">
          Based on recent winners and how concentrated your picks are. More votes = sharper profile.
        </div>
      </div>

      <div className="glass rounded-3xl p-6">
        <h2 className="text-sm font-semibold text-white/85">Top signals (TMDB IDs)</h2>
        <div className="mt-3 grid gap-2 text-sm text-white/75">
          <Row label="Favorite genre" value={insightsQuery.data?.topGenre ? `#${insightsQuery.data.topGenre.id}` : '—'} />
          <Row label="Most picked actor" value={insightsQuery.data?.topActor ? `#${insightsQuery.data.topActor.id}` : '—'} />
          <Row label="Most picked director" value={insightsQuery.data?.topDirector ? `#${insightsQuery.data.topDirector.id}` : '—'} />
        </div>
      </div>
    </div>
  )
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="glass rounded-3xl p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="text-xs text-white/60">{label}</div>
        <div className="text-white/60">{icon}</div>
      </div>
      <div className="mt-2 text-2xl font-semibold">{value}</div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-6">
      <div className="text-white/60">{label}</div>
      <div className="font-mono text-white/85">{value}</div>
    </div>
  )
}

function buildTasteProfile({ totalVotes, topGenreCount }: { totalVotes: number; topGenreCount: number }) {
  if (totalVotes < 10) {
    return { label: 'Warming up', blurb: 'Your profile is still forming — keep swiping to lock in your tastes.' }
  }

  const concentration = totalVotes ? topGenreCount / totalVotes : 0
  if (concentration > 0.35) {
    return {
      label: 'Focused',
      blurb: 'You show a strong genre preference and pick consistently when matchups get close.',
    }
  }

  return {
    label: 'Eclectic',
    blurb: 'You bounce between genres — you probably care more about vibe than labels.',
  }
}
