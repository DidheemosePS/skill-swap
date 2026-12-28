import type { MemberRecord } from '../types'

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/**
 * The requester's record in one line, so whoever answers a request can judge it at a glance.
 * It replaces any price: the MVP is free, and acceptance rests on this.
 */
export function describeRecord({ sessionsTaught, sessionsLearned, noShows, lateCancels }: MemberRecord) {
  if (sessionsTaught + sessionsLearned + noShows + lateCancels === 0) return 'New member · no sessions yet'
  const parts = [`Taught ${sessionsTaught}`, `Learned ${sessionsLearned}`]
  // Absences are named only when there are some, so a clean record reads short.
  // A non-breaking hyphen (U+2011), so a narrow line never splits it into "no-" and "show".
  if (noShows > 0) parts.push(plural(noShows, 'no\u2011show'))
  if (lateCancels > 0) parts.push(plural(lateCancels, 'late cancel'))
  return parts.join(' · ')
}

// shortcut: a few hand-written checks run once in dev; move to a test runner when the frontend gets one.
if (import.meta.env.DEV) {
  const base = { sessionsTaught: 0, sessionsLearned: 0, noShows: 0, lateCancels: 0, attendanceRate: null, isReliable: false }
  console.assert(describeRecord(base) === 'New member · no sessions yet')
  console.assert(describeRecord({ ...base, sessionsTaught: 6, sessionsLearned: 3, noShows: 1 }) === 'Taught 6 · Learned 3 · 1 no\u2011show')
  console.assert(describeRecord({ ...base, sessionsTaught: 1, lateCancels: 2 }) === 'Taught 1 · Learned 0 · 2 late cancels')
}
