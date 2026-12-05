import type { AsyncStatus } from '../../hooks/useAsyncData'
import type { MatchRecommendation, UpcomingSession } from '../../types'
import AlertBanner from '../common/AlertBanner'
import Skeleton from '../common/Skeleton'
import WeekDayCell from './WeekDayCell'
import { buildWeek } from './weekDays'

interface WeekStripProps {
  status: AsyncStatus
  onRetry: () => void
  now: number
  upcoming: UpcomingSession[]
  incoming: MatchRecommendation[]
  imminent: UpcomingSession | null
  onOpenRequest: (match: MatchRecommendation) => void
}

// The page's top: the seven days from today in one white strip, today in black. Seven columns from 1024px;
// narrower screens scroll the days sideways (snapping to each), so a day never squeezes below a readable width.
// relative: the hidden screen-reader dates are absolutely placed, and must clip inside the strip, not widen the page.
const STRIP = 'relative grid grid-cols-[repeat(7,minmax(11rem,1fr))] snap-x overflow-x-auto rounded-[14px] border border-line bg-card divide-x divide-line lg:grid-cols-7 lg:overflow-hidden'

export default function WeekStrip({ status, onRetry, now, upcoming, incoming, imminent, onOpenRequest }: WeekStripProps) {
  const week = buildWeek(now, upcoming, incoming)
  // A reload keeps the week on screen; only the first load shows the skeleton.
  const isFirstLoad = status === 'loading' && upcoming.length === 0 && incoming.length === 0
  const isEmpty = week.every((day) => day.sessions.length === 0 && day.asks.length === 0)

  return (
    <section aria-labelledby="week-heading" className="mt-6">
      <h2 id="week-heading" className="sr-only">This week</h2>
      {status === 'error' && <AlertBanner message="We couldn't load your week." onRetry={onRetry} />}
      {isFirstLoad && (
        <div role="status" aria-label="Loading your week" className={STRIP}>
          {week.map((day) => (
            <div key={day.key} className={`min-h-40 space-y-3 p-3.5 ${day.isToday ? 'bg-next' : ''}`}>
              <Skeleton className="h-5 w-14" />
              {day.isToday && <Skeleton className="h-14 w-full" />}
            </div>
          ))}
        </div>
      )}
      {status !== 'error' && !isFirstLoad && (
        // A keyboard user can scroll the strip too: it takes focus when it overflows on a narrow screen.
        <ol tabIndex={0} aria-label="The next seven days" className={`${STRIP} outline-none focus-visible:ring-2 focus-visible:ring-accent`}>
          {week.map((day) => <WeekDayCell key={day.key} day={day} imminent={day.isToday ? imminent : null} onOpenRequest={onOpenRequest} />)}
        </ol>
      )}
      {status !== 'error' && !isFirstLoad && isEmpty && !imminent && <p className="mt-3 text-sm text-muted">Nothing booked this week. Find someone to swap with below, or in Explore.</p>}
    </section>
  )
}
