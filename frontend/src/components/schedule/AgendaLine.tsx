import { Link } from 'react-router-dom'
import { useCurrentUser } from '../../hooks/useAuth'
import type { AgendaItem } from '../../hooks/useSessionsPage'
import type { SessionDetail } from '../../types'
import { CANCEL_CUTOFF_MS, canOfferAlternatives, formatCountdown, isLateCancel } from '../../utils/sessions'
import { formatSlotTime } from '../../utils/timeSlots'
import { getButtonClasses } from '../common/buttonStyles'
import StatusChip from '../common/StatusChip'
import JoinMeetingButton from './JoinMeetingButton'
import { swapTitle } from './sessionLabels'

export interface AgendaActions {
  onReschedule: (session: SessionDetail) => void
  onCancel: (session: SessionDetail) => void
}

interface AgendaLineProps extends AgendaActions {
  item: AgendaItem
  // "Today 21:45", said to screen readers, since the date block is read once for its whole day.
  label: string
  now: number
  isImminent: boolean
}

// Quiet, but underlined at rest so Reschedule and Cancel read as actions, not as plain text.
const quiet = 'rounded font-medium text-muted underline decoration-line-strong underline-offset-2 outline-none hover:text-ink hover:decoration-current focus-visible:ring-2 focus-visible:ring-accent'
const action = getButtonClasses('secondary', 'lg:min-h-9 lg:px-4')
const linkAction = 'inline-flex min-h-11 items-center rounded text-sm font-medium text-ink underline underline-offset-3 outline-none hover:text-accent-strong focus-visible:ring-2 focus-visible:ring-accent lg:min-h-9'

/**
 * One session in the agenda: its time, the swap's name, one quiet line and one action. A requested time is the
 * same row with its time greyed and a chip saying whose turn it is, until a time is agreed in Messages.
 */
export default function AgendaLine({ item, label, now, isImminent, onReschedule, onCancel }: AgendaLineProps) {
  const me = useCurrentUser()
  const booked = item.kind === 'booked' ? item.session : null
  const request = item.kind === 'requested' ? item.request : null
  const partner = booked?.partner ?? request!.partner
  const first = partner.name.split(' ')[0]
  const deal = booked ?? request!
  const title = swapTitle({ partnerName: partner.name, skillName: deal.skillName, returnSkillName: deal.returnSkillName, isTeaching: deal.isTeaching })
  const hasStarted = Date.parse(item.at) <= now
  const canChange = booked && !hasStarted && !isImminent

  return (
    <li aria-label={`${label}, ${partner.name}`} className="grid grid-cols-[3.25rem_minmax(0,1fr)] items-center gap-x-4 gap-y-2.5 sm:grid-cols-[3.25rem_minmax(0,1fr)_auto]">
      {/* Level with the session's name: on a phone the row grows tall, and a centred time drifts away from it. */}
      <span className={`figures self-start pt-0.5 text-[14px] font-medium sm:self-center sm:pt-0 ${request ? 'text-faint' : 'text-ink'}`}>{formatSlotTime(item.at)}</span>
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link to={`/user/${partner.id}`} className="rounded text-[15px] font-semibold text-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent">{title}</Link>
          {request && <StatusChip tone={request.awaitingMe ? 'you' : 'waiting'} label={request.awaitingMe ? 'Your turn' : 'Their turn'} />}
        </p>
        <p className="text-[14px] text-muted">
          {request ? (
            <>Requested{request.expiresAt && <> · expires in <span className="figures">{formatCountdown(Date.parse(request.expiresAt) - now)}</span></>}</>
          ) : isImminent ? (
            <>Starts in <span className="figures">{Math.max(Math.ceil((Date.parse(item.at) - now) / 60_000), 1)}</span> min</>
          ) : canChange ? (
            <span className="flex flex-wrap gap-x-3">
              {/* The cutoff is said up front, so a late cancel's cost is never a surprise in the dialog. */}
              <span>{isLateCancel(item.at, now) ? 'Past the free-cancel time' : <>Free to cancel until <span className="figures">{formatSlotTime(new Date(Date.parse(item.at) - CANCEL_CUTOFF_MS).toISOString())}</span></>}</span>
              {canOfferAlternatives(booked, me.id) && <button type="button" onClick={() => onReschedule(booked)} className={quiet}>Reschedule</button>}
              <button type="button" onClick={() => onCancel(booked)} className={quiet}>Cancel</button>
            </span>
          ) : 'In progress'}
        </p>
      </div>
      <div className="col-start-2 sm:col-start-3">
        {request && (request.awaitingMe
          ? <Link to={`/messages?peer=${partner.id}`} className={action}>Reply<span className="sr-only"> to {first}</span></Link>
          : <Link to={`/messages?peer=${partner.id}`} className={linkAction}>View request<span className="sr-only"> to {first}</span></Link>)}
        {/* The session starting now joins from its own row: the page's one primary action. */}
        {booked && isImminent && <JoinMeetingButton session={booked} now={now} partnerName={first} className="lg:min-h-9 lg:px-4" />}
        {booked && !isImminent && booked.conversationExists && <Link to={`/messages?peer=${partner.id}`} className={action}>Chat<span className="sr-only"> with {first}</span></Link>}
      </div>
    </li>
  )
}
