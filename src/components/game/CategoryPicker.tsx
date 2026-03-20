import React from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import type { Category, CategoryType, ContentType } from '../../types/supabase'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { listCategories, searchCategoryTmdb, syncGenresToSupabase, upsertCategory } from '../../services/categories'
import { cn } from '../../lib/cn'

export function CategoryPicker({
  contentType,
  onContentTypeChange,
  categoryType,
  onCategoryTypeChange,
  category,
  onCategoryChange,
}: {
  contentType: ContentType
  onContentTypeChange: (t: ContentType) => void
  categoryType: CategoryType
  onCategoryTypeChange: (t: CategoryType) => void
  category: Category | null
  onCategoryChange: (c: Category | null) => void
}) {
  const [search, setSearch] = React.useState('')
  const debounced = useDebouncedValue(search, 250)

  const genresQuery = useQuery({
    queryKey: ['categories', 'genre', contentType],
    queryFn: async () => {
      await syncGenresToSupabase(contentType)
      return await listCategories('genre')
    },
    enabled: categoryType === 'genre',
  })

  const searchQuery = useQuery({
    queryKey: ['tmdb-search', categoryType, debounced],
    queryFn: () => searchCategoryTmdb({ type: categoryType as Exclude<CategoryType, 'genre'>, query: debounced }),
    enabled: categoryType !== 'genre' && debounced.trim().length >= 2,
  })

  async function onPickTmdbResult(result: { tmdbId: number; name: string }) {
    const c = await upsertCategory({ type: categoryType, name: result.name, tmdbId: result.tmdbId })
    onCategoryChange(c)
    setSearch('')
  }

  return (
    <div className="glass rounded-3xl p-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-wrap gap-2">
          <Segmented
            value={contentType}
            onChange={onContentTypeChange}
            options={[
              { value: 'movie', label: 'Movies' },
              { value: 'series', label: 'Series' },
            ]}
          />
          <select
            value={categoryType}
            onChange={(e) => {
              onCategoryTypeChange(e.target.value as CategoryType)
              onCategoryChange(null)
              setSearch('')
            }}
            className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm outline-none focus:border-white/20"
          >
            <option value="genre">Genre</option>
            <option value="actor">Actor</option>
            <option value="director">Director</option>
            <option value="music">Music Director</option>
            <option value="franchise">Franchise</option>
          </select>
        </div>

        <div className="text-xs text-white/60">
          {category ? (
            <>
              Selected: <span className="text-white/80">{category.name}</span>
            </>
          ) : (
            'Pick a category to focus your rankings'
          )}
        </div>
      </div>

      <div className="mt-3">
        {categoryType === 'genre' ? (
          <select
            value={category?.id ?? ''}
            onChange={(e) => {
              const id = e.target.value
              const picked = genresQuery.data?.find((g) => g.id === id) ?? null
              onCategoryChange(picked)
            }}
            className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm outline-none focus:border-white/20"
          >
            <option value="">All genres</option>
            {(genresQuery.data ?? []).map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        ) : (
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-white/50" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-2xl border border-white/10 bg-white/5 py-3 pl-10 pr-4 text-sm outline-none focus:border-white/20"
              placeholder={`Search ${categoryType}…`}
            />
            {searchQuery.data?.length ? (
              <div className="mt-2 overflow-hidden rounded-2xl border border-white/10 bg-black/40">
                {searchQuery.data.slice(0, 8).map((r) => (
                  <button
                    type="button"
                    key={`${r.tmdbId}`}
                    onClick={() => void onPickTmdbResult({ tmdbId: r.tmdbId, name: r.name })}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm hover:bg-white/10"
                  >
                    <div className="min-w-0">
                      <div className="truncate">{r.name}</div>
                      {r.hint ? <div className="text-xs text-white/50">{r.hint}</div> : null}
                    </div>
                    <div className="text-xs text-white/50">TMDB #{r.tmdbId}</div>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  )
}

function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T
  onChange: (v: T) => void
  options: Array<{ value: T; label: string }>
}) {
  return (
    <div className="flex rounded-2xl bg-white/5 p-1 ring-1 ring-white/10">
      {options.map((opt) => (
        <button
          type="button"
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className={cn(
            'rounded-2xl px-4 py-2 text-sm transition',
            value === opt.value ? 'bg-white/10 text-white' : 'text-white/70 hover:text-white',
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}

