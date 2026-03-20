import { motion } from 'framer-motion'
import { cn } from '../../lib/cn'
import type { MatchupItem } from '../../services/rankflixApi'

export function ContentCard({
  item,
  side,
  selected,
  onClick,
  disabled,
}: {
  item: MatchupItem
  side: 'left' | 'right'
  selected: boolean
  disabled: boolean
  onClick: () => void
}) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={disabled}
      whileHover={disabled ? undefined : { scale: 1.01 }}
      className={cn(
        'glass group relative w-full overflow-hidden rounded-3xl text-left transition',
        selected ? 'ring-2 ring-white/60' : 'ring-1 ring-white/10 hover:ring-white/25',
        disabled ? 'cursor-not-allowed opacity-80' : 'cursor-pointer',
      )}
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden">
        {item.content.poster_url ? (
          <img
            src={item.content.poster_url}
            alt={item.content.title}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="grid h-full w-full place-items-center bg-white/5 text-sm text-white/60">No poster</div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-4">
          <div className="text-xs text-white/60">{item.content.release_year ?? '—'}</div>
          <div className="mt-1 line-clamp-2 text-base font-semibold leading-tight">{item.content.title}</div>
          <div className="mt-1 text-xs text-white/60">
            ELO <span className="font-mono">{Math.round(item.elo)}</span>
          </div>
        </div>
      </div>

      <div
        className={cn(
          'pointer-events-none absolute top-3 rounded-full bg-black/50 px-3 py-1 text-xs text-white/70 ring-1 ring-white/10',
          side === 'left' ? 'left-3' : 'right-3',
        )}
      >
        {side === 'left' ? 'Left' : 'Right'}
      </div>
    </motion.button>
  )
}

