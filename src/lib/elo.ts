export type EloUpdate = {
  expectedA: number
  expectedB: number
  newA: number
  newB: number
}

export function expectedScore(ratingA: number, ratingB: number) {
  return 1 / (1 + 10 ** ((ratingB - ratingA) / 400))
}

export function updateElo({
  ratingA,
  ratingB,
  winner,
  kFactor,
}: {
  ratingA: number
  ratingB: number
  winner: 'a' | 'b'
  kFactor: number
}): EloUpdate {
  const expectedA = expectedScore(ratingA, ratingB)
  const expectedB = 1 - expectedA
  const actualA = winner === 'a' ? 1 : 0
  const actualB = 1 - actualA

  const newA = Math.round(ratingA + kFactor * (actualA - expectedA))
  const newB = Math.round(ratingB + kFactor * (actualB - expectedB))

  return { expectedA, expectedB, newA, newB }
}

