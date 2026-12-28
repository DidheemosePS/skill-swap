import type { AgendaItem } from '../../hooks/useSessionsPage'
import { formatSlotTime } from '../../utils/timeSlots'
import AgendaLine from './AgendaLine'
import type { AgendaActions } from './AgendaLine'

interface SessionAgendaProps extends AgendaActions {
  items: AgendaItem[]
  now: number
  // The session starting now, which gets the page's one primary (Join) on its own row.
  imminentId: string | null
}

const DAY_MS = 86_400_000
const dayKey = (iso: string) => new Date(iso).toDateString()
const itemKey = (item: AgendaItem) => (item.kind === 'booked' ? item.session.id : item.request.requestId)

function dayName(iso: string, now: number) {
  if (dayKey(iso) === dayKey(new Date(now).toISOString())) return 'Today'
  if (dayKey(iso) === dayKey(new Date(now + DAY_MS).toISOString())) return 'Tmrw'
  // The month joins the weekday only once the agenda reaches another month, so day numbers stay unambiguous.
  const sameMonth = new Date(iso).getMonth() === new Date(now).getMonth()
  return new Intl.DateTimeFormat(undefined, sameMonth ? { weekday: 'short' } : { weekday: 'short', month: 'short' }).format(new Date(iso))
}

/**
 * Coming up as an agenda: one hairline row per day, its date block on the left (today in magenta) and that day's
 * sessions in time order beside it, so the week reads at a glance. Items arrive sorted by time.
 */
export default function SessionAgenda({ items, now, imminentId, ...actions }: SessionAgendaProps) {
  const days: AgendaItem[][] = []
  for (const item of items) {
    const last = days[days.length - 1]
    if (last && dayKey(last[0].at) === dayKey(item.at)) last.push(item)
    else days.push([item])
  }

  return (
    <ol aria-label="Coming up by day">
      {days.map((day) => {
        const name = dayName(day[0].at, now)
        const isToday = name === 'Today'
        return (
          <li key={dayKey(day[0].at)} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-4 border-b border-line py-4 sm:gap-x-5">
            <p aria-hidden="true" className={`pt-0.5 text-center leading-tight ${isToday ? 'text-accent-strong' : 'text-faint'}`}>
              <span className="figures block text-[11px] font-medium uppercase">{name}</span>
              <span className={`figures block text-2xl font-medium ${isToday ? 'text-accent-strong' : 'text-ink'}`}>{new Date(day[0].at).getDate()}</span>
            </p>
            <ol className="flex flex-col gap-4">
              {day.map((item) => (
                <AgendaLine
                  key={itemKey(item)}
                  item={item}
                  label={`${name === 'Tmrw' ? 'Tomorrow' : name} ${new Date(item.at).getDate()}, ${formatSlotTime(item.at)}`}
                  now={now}
                  isImminent={item.kind === 'booked' && item.session.id === imminentId}
                  {...actions}
                />
              ))}
            </ol>
          </li>
        )
      })}
    </ol>
  )
}
