import { CURRENT_USER_ID, mockCurrentUser, mockSessions } from '../data/mockData'
import { NEW_MEMBER_RECORD, recordOf } from '../data/mock/records'
import type { MemberRecord } from '../types'
import { apiRequest, isRealApi } from './apiClient'
import { mockRequest } from './mockClient'
import { runSessionChecks } from './sessionActions'

/**
 * The current user's record, worked out from the mock sessions so it moves as sessions settle.
 * The real backend computes the same thing behind GET /users/me/record.
 */
export function getMyRecord(): MemberRecord {
  const mine = mockSessions.filter((session) => [session.teacherId, session.learnerId].includes(CURRENT_USER_ID))
  const completed = mine.filter((session) => session.status === 'completed')
  // A two-way swap teaches both ways, so it counts on both sides.
  const sessionsTaught = completed.filter((session) => session.teacherId === CURRENT_USER_ID || session.returnSkillId).length
  const sessionsLearned = completed.filter((session) => session.learnerId === CURRENT_USER_ID || session.returnSkillId).length
  const noShows = mine.filter(
    (session) => session.status === 'mutual_no_show' || (session.status === 'no_show_confirmed' && session.noShow?.absentId === CURRENT_USER_ID),
  ).length
  const lateCancels = mine.filter((session) => session.cancellation?.late && session.cancellation.cancelledBy === CURRENT_USER_ID).length
  const attended = mine.filter((session) => session.status === 'completed' || (session.status === 'no_show_confirmed' && session.noShow?.absentId !== CURRENT_USER_ID)).length
  const settled = attended + noShows + lateCancels
  return {
    sessionsTaught,
    sessionsLearned,
    noShows,
    lateCancels,
    attendanceRate: settled === 0 ? null : attended / settled,
    isReliable: mockCurrentUser.isReliable,
  }
}

export const getRecord = (userId: string) => (userId === CURRENT_USER_ID ? getMyRecord() : recordOf(userId))

// GET /users/me/record as the backend sends it.
interface RecordResponse {
  sessions_taught: number
  sessions_learned: number
  no_shows: number
  late_cancels: number
  attendance_rate: number | null
  is_reliable: boolean
}

/** Runs the session checks first, so a session that just settled already counts. */
export async function fetchMyRecord(): Promise<MemberRecord> {
  if (isRealApi) {
    const record = await apiRequest<RecordResponse>('/users/me/record')
    return {
      sessionsTaught: record.sessions_taught,
      sessionsLearned: record.sessions_learned,
      noShows: record.no_shows,
      lateCancels: record.late_cancels,
      attendanceRate: record.attendance_rate,
      isReliable: record.is_reliable,
    }
  }
  runSessionChecks()
  return mockRequest('record', getMyRecord(), NEW_MEMBER_RECORD)
}
