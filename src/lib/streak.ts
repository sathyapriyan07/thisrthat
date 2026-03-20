const KEY = 'rankflix.streak.v1'

type StreakState = { count: number; lastAt: number }

export function readStreak(): StreakState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { count: 0, lastAt: 0 }
    const parsed = JSON.parse(raw) as StreakState
    if (!parsed || typeof parsed.count !== 'number' || typeof parsed.lastAt !== 'number') return { count: 0, lastAt: 0 }
    return parsed
  } catch {
    return { count: 0, lastAt: 0 }
  }
}

export function bumpStreak(now = Date.now()) {
  const prev = readStreak()
  const within = now - prev.lastAt <= 10 * 60_000
  const next = { count: within ? prev.count + 1 : 1, lastAt: now }
  localStorage.setItem(KEY, JSON.stringify(next))
  return next
}

export function resetStreak() {
  localStorage.removeItem(KEY)
}

