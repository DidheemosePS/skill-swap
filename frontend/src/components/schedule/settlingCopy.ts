import type { SessionDetail } from '../../types'
import { getExpectedOutcome, getSettlesAtMs } from '../../utils/sessions'
import { formatSlotDateTime, formatSlotTime } from '../../utils/timeSlots'

const DAY_MS = 86_400_000
const dayKey = (ms: number) => new Date(ms).toDateString()

/** "at 19:00 tomorrow" reads faster than a date, and the settle time is always within a day or two. */
export function formatSettleTime(ms: number, now: number) {
  const iso = new Date(ms).toISOString()
  if (dayKey(ms) === dayKey(now)) return `at ${formatSlotTime(iso)} today`
  if (dayKey(ms) === dayKey(now + DAY_MS)) return `at ${formatSlotTime(iso)} tomorrow`
  return `on ${formatSlotDateTime(iso)}`
}

// What the outcome does to the record, said from this member's side. Nothing else moves: the MVP is free.
function recordLine(outcome: ReturnType<typeof getExpectedOutcome>, iWasAbsent: boolean, first: string, when: string) {
  if (outcome === 'completed') return `It counts as completed ${when}.`
  if (outcome === 'mutual_no_show') return `It counts as a no-show for both of you ${when}.`
  return iWasAbsent ? `It counts as your no-show ${when}.` : `It counts as ${first}'s no-show ${when}.`
}

/**
 * The outcome the attendance records show and when it's final, in one or two short sentences:
 * "You both joined. It counts as completed at 19:00 tomorrow."
 */
export function getSettlingLine(session: SessionDetail, now: number) {
  const first = session.partner.name.split(' ')[0]
  const when = formatSettleTime(getSettlesAtMs(session), now)
  const outcome = getExpectedOutcome(session)
  const iWasAbsent = (outcome === 'no_show_teacher') === session.isTeaching
  if (outcome === 'completed') return `You both joined. ${recordLine(outcome, false, first, when)}`
  if (outcome === 'mutual_no_show') return `Neither of you joined. ${recordLine(outcome, true, first, when)}`
  const who = iWasAbsent ? "You didn't join." : `${first} didn't join.`
  return `${who} ${recordLine(outcome, iWasAbsent, first, when)}`
}

/** Said after Confirm now: settled at once when the partner had confirmed already, otherwise still waiting. */
export function getConfirmedMessage(session: SessionDetail, settled: boolean, now: number) {
  const first = session.partner.name.split(' ')[0]
  if (!settled) return `Confirmed. It settles once ${first} confirms too, or ${formatSettleTime(getSettlesAtMs(session), now)}.`
  return `Settled. Your session with ${first} is recorded.`
}
