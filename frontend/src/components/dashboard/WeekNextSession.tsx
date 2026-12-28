import { useNow } from '../../hooks/useNow'
import type { UpcomingSession } from '../../types'
import { getJoinState, JOIN_WINDOW_MINUTES } from '../../utils/sessions'
import { formatSlotTime } from '../../utils/timeSlots'
import JoinMeetingButton from '../schedule/JoinMeetingButton'
import { swapTitle } from '../schedule/sessionLabels'

/**
 * The session starting within the hour, at the top of today's black cell: the swap, its time and the minutes
 * left, then Join once the room opens. The minutes update quietly every 15 seconds, so nothing ticks for attention.
 */
export default function WeekNextSession({ session }: { session: UpcomingSession & { returnSkillName?: string | null } }) {
  const now = useNow(15_000)
  const msUntilStart = Date.parse(session.startsAt) - now
  const minutes = Math.max(Math.ceil(msUntilStart / 60_000), 1)
  const firstName = session.partner.name.split(' ')[0]

  return (
    <div id="starting-soon" className="rounded-[8px] bg-white/10 px-2.5 py-2 text-[13px] leading-snug">
      <p>{swapTitle({ partnerName: session.partner.name, skillName: session.skillName, returnSkillName: session.returnSkillName, isTeaching: session.isTeaching })}</p>
      <p className="figures mt-0.5 text-[12px] text-white/70">
        {formatSlotTime(session.startsAt)} · <span role="timer">{msUntilStart > 0 ? `in ${minutes} min` : 'now'}</span>
      </p>
      {getJoinState(session, now) === 'open' ? (
        <JoinMeetingButton session={session} now={now} partnerName={firstName} variant="onNext" className="mt-2.5 w-full lg:min-h-9 lg:px-3" />
      ) : (
        <p className="mt-2 text-[12px] text-white/80">Join opens {JOIN_WINDOW_MINUTES} min before</p>
      )}
    </div>
  )
}
