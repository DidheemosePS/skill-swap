import { Link } from 'react-router-dom'
import type { MatchRecommendation, UpcomingSession } from '../../types'
import { formatSlotTime } from '../../utils/timeSlots'
import WeekNextSession from './WeekNextSession'
import type { WeekDay } from './weekDays'

interface WeekDayCellProps {
  day: WeekDay
  // The session starting within the hour; it leads today's cell with its Join.
  imminent: UpcomingSession | null
  onOpenRequest: (match: MatchRecommendation) => void
}

// More than this and the cell would outgrow its neighbours; the rest are one tap away on Sessions.
const MAX_ITEMS = 3
const first = (name: string) => name.split(' ')[0]
const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'short' })
const fullDate = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' })

/**
 * One day of the week strip: its date, then what happens on it. Today is the black cell; a booked session is a
 * quiet note that opens Sessions, and times waiting on the member's answer are pink and open the request.
 */
export default function WeekDayCell({ day, imminent, onOpenRequest }: WeekDayCellProps) {
  const { isToday } = day
  const sessions = day.sessions.filter((session) => session.id !== imminent?.id)
  const note = 'block w-full rounded-[8px] px-2.5 py-2 text-left text-[13px] leading-snug outline-none transition-colors duration-180 ease-kit focus-visible:ring-2 focus-visible:ring-accent'
  const quiet = isToday ? 'bg-white/10 hover:bg-white/15' : 'bg-shell hover:bg-ink/[0.06]'
  const time = `figures mt-0.5 block text-[12px] ${isToday ? 'text-white/70' : 'text-faint'}`
  // Answers owed first, then booked sessions; what doesn't fit is counted under "+N more".
  const room = MAX_ITEMS - (imminent && isToday ? 1 : 0)
  const asks = day.asks.slice(0, room)
  const shownSessions = sessions.slice(0, room - asks.length)
  const hidden = day.asks.length + sessions.length - asks.length - shownSessions.length

  return (
    <li className={`flex min-h-40 snap-start flex-col gap-2 p-3.5 ${isToday ? 'bg-next text-white' : ''}`}>
      <h3 className={`figures flex items-baseline gap-1.5 text-[12px] font-medium ${isToday ? 'text-white' : 'text-faint'}`}>
        <span aria-hidden="true" className="uppercase">{weekday.format(day.date)} <b className={`text-xl font-medium ${isToday ? 'text-white' : 'text-ink'}`}>{day.date.getDate()}</b></span>
        <span className="sr-only">{isToday ? 'Today, ' : ''}{fullDate.format(day.date)}</span>
      </h3>
      {isToday && imminent && <WeekNextSession session={imminent} />}
      <ul className="flex flex-col gap-1.5">
        {asks.map(({ match, slots }) => (
          <li key={match.id}>
            <button type="button" onClick={() => onOpenRequest(match)} className={`${note} bg-blush text-accent-strong hover:bg-accent-soft`}>
              {first(match.peer.name)} asks for <span className="figures">{slots.map(formatSlotTime).join(' or ')}</span>
              <span className="mt-0.5 block text-[12px] font-medium">Needs your answer</span>
            </button>
          </li>
        ))}
        {shownSessions.map((session) => (
          <li key={session.id}>
            <Link to="/sessions" className={`${note} ${quiet}`}>
              {session.isTeaching ? 'Teaching' : 'Learning'} {session.skillName}, {first(session.partner.name)}
              <span className={time}>{formatSlotTime(session.startsAt)}</span>
            </Link>
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <Link to="/sessions" className={`mt-auto self-start rounded text-[13px] font-medium underline underline-offset-3 outline-none focus-visible:ring-2 focus-visible:ring-accent ${isToday ? 'text-white' : 'text-ink'}`}>
          <span className="figures">+{hidden}</span> more
        </Link>
      )}
    </li>
  )
}
