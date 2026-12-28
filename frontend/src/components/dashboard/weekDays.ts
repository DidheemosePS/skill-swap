import { isSlotAcceptable } from '../../services/swapRequestActions'
import type { MatchRecommendation, UpcomingSession } from '../../types'

// A request's proposed times that fall on one day, waiting for the member's answer.
export interface DayAsk {
  match: MatchRecommendation
  slots: string[]
}

export interface WeekDay {
  key: string
  date: Date
  isToday: boolean
  sessions: UpcomingSession[]
  asks: DayAsk[]
}

const DAYS = 7
const dayKey = (date: Date) => date.toDateString()

/**
 * The seven days from today, each holding its booked sessions and the request times it would hold if accepted.
 * Local days, so a 23:30 session sits on the day the member sees on their clock. Later sessions live on Sessions.
 */
export function buildWeek(now: number, upcoming: UpcomingSession[], incoming: MatchRecommendation[]): WeekDay[] {
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  const days: WeekDay[] = Array.from({ length: DAYS }, (_, index) => {
    const date = new Date(start)
    date.setDate(start.getDate() + index)
    return { key: dayKey(date), date, isToday: index === 0, sessions: [], asks: [] }
  })
  const byKey = new Map(days.map((day) => [day.key, day]))

  for (const session of upcoming) byKey.get(dayKey(new Date(session.startsAt)))?.sessions.push(session)

  // Only requests the member still has to answer, and only times that can still be accepted.
  for (const match of incoming) {
    const request = match.pendingRequest
    if (!request?.awaitingMe) continue
    for (const slot of request.proposedSlots.filter((startsAt) => isSlotAcceptable(startsAt, now))) {
      const day = byKey.get(dayKey(new Date(slot)))
      if (!day) continue
      const ask = day.asks.find((item) => item.match.id === match.id)
      if (ask) ask.slots.push(slot)
      else day.asks.push({ match, slots: [slot] })
    }
  }
  return days
}
