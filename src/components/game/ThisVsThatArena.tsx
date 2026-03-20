import React from 'react'
import { motion } from 'framer-motion'
import type { Matchup } from '../../services/rankflixApi'
import { ContentCard } from './ContentCard'

export function ThisVsThatArena({
  matchup,
  disabled,
  onPick,
}: {
  matchup: Matchup
  disabled: boolean
  onPick: (winner: 'a' | 'b') => void
}) {
  const [selected, setSelected] = React.useState<'a' | 'b' | null>(null)

  React.useEffect(() => {
    setSelected(null)
  }, [matchup.a.content.id, matchup.b.content.id])

  function pick(winner: 'a' | 'b') {
    if (disabled) return
    setSelected(winner)
    onPick(winner)
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <SwipeCard side="left" disabled={disabled} onSwipe={() => pick('a')}>
        <ContentCard item={matchup.a} side="left" selected={selected === 'a'} disabled={disabled} onClick={() => pick('a')} />
      </SwipeCard>
      <SwipeCard side="right" disabled={disabled} onSwipe={() => pick('b')}>
        <ContentCard item={matchup.b} side="right" selected={selected === 'b'} disabled={disabled} onClick={() => pick('b')} />
      </SwipeCard>
    </div>
  )
}

function SwipeCard({
  side,
  disabled,
  onSwipe,
  children,
}: {
  side: 'left' | 'right'
  disabled: boolean
  onSwipe: () => void
  children: React.ReactNode
}) {
  const threshold = 120

  return (
    <motion.div
      drag={disabled ? false : 'x'}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.2}
      onDragEnd={(_, info) => {
        if (disabled) return
        if (side === 'left' && info.offset.x < -threshold) onSwipe()
        if (side === 'right' && info.offset.x > threshold) onSwipe()
      }}
      whileDrag={{ rotate: side === 'left' ? -2 : 2, scale: 1.01 }}
      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
    >
      {children}
    </motion.div>
  )
}
