import type { MemberRecord } from '../../types'

export const NEW_MEMBER_RECORD: MemberRecord = { sessionsTaught: 0, sessionsLearned: 0, noShows: 0, lateCancels: 0, attendanceRate: null, isReliable: false }

// Taught plus learned matches each member's completedSessions in users.ts, so the profile and the request card agree.
export const mockRecords: Record<string, MemberRecord> = {
  'user-bea': { sessionsTaught: 30, sessionsLearned: 12, noShows: 0, lateCancels: 1, attendanceRate: 0.98, isReliable: true },
  'user-cole': { sessionsTaught: 16, sessionsLearned: 8, noShows: 2, lateCancels: 0, attendanceRate: 0.92, isReliable: false },
  'user-dina': { sessionsTaught: 5, sessionsLearned: 10, noShows: 1, lateCancels: 1, attendanceRate: 0.88, isReliable: false },
  'user-evan': { sessionsTaught: 7, sessionsLearned: 4, noShows: 1, lateCancels: 0, attendanceRate: 0.92, isReliable: false },
  'user-faye': { sessionsTaught: 25, sessionsLearned: 8, noShows: 0, lateCancels: 0, attendanceRate: 1, isReliable: true },
  'user-gus': { sessionsTaught: 3, sessionsLearned: 4, noShows: 2, lateCancels: 1, attendanceRate: 0.7, isReliable: false },
  'user-hana': { sessionsTaught: 12, sessionsLearned: 7, noShows: 0, lateCancels: 0, attendanceRate: 1, isReliable: true },
  'user-ivo': { sessionsTaught: 6, sessionsLearned: 4, noShows: 1, lateCancels: 0, attendanceRate: 0.91, isReliable: false },
}

/** Snapshot for a request fixture. The real API reads the record when the message is fetched. */
export const recordOf = (userId: string): MemberRecord => ({ ...(mockRecords[userId] ?? NEW_MEMBER_RECORD) })
