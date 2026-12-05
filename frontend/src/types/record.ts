// A member's credibility, which recipients use to accept or decline a request. The server computes it from
// settled sessions; see "Computed field: record" in API_INTEGRATION_MAP.md.
export interface MemberRecord {
  sessionsTaught: number
  sessionsLearned: number
  noShows: number
  lateCancels: number
  // Attended over attended plus absences; null before any session has settled.
  attendanceRate: number | null
  isReliable: boolean
}
