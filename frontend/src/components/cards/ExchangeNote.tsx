import { Link } from 'react-router-dom'
import { useNow } from '../../hooks/useNow'
import type { MemberProfile, UserSkill, WeeklyAvailability } from '../../types'
import { slotKey, WEEKDAYS } from '../../utils/availability'
import { getJoinState } from '../../utils/sessions'
import { PROFICIENCY_LABELS } from '../../utils/skills'
import { formatSlotDateTime } from '../../utils/timeSlots'
import Button from '../common/Button'
import { getButtonClasses } from '../common/buttonStyles'
import JoinMeetingButton from '../schedule/JoinMeetingButton'

interface ExchangeNoteProps {
  profile: MemberProfile
  // Both weeks in the viewer's timezone, so the shared hours match the grid and the booking picker.
  theirWeek: WeeklyAvailability
  yourWeek: WeeklyAvailability | null
  onRequest: () => void
}

const SOON_MS = 60 * 60_000
const findSkill = (skills: UserSkill[], ids: string[]) => skills.find(({ skill }) => ids.includes(skill.id))
const clock = (hours: number[]) => hours.map((hour) => `${String(hour).padStart(2, '0')}:00`).join(', ')

// "Mon & Wed · 10:00, 11:00" when the shared hours repeat across days, else each day with its own hours.
function describeShared(theirs: WeeklyAvailability, yours: WeeklyAvailability | null) {
  const yourKeys = new Set(yours?.slots.map(slotKey) ?? [])
  const byDay = WEEKDAYS.map((day) => ({
    day: day.short,
    hours: theirs.slots.filter((slot) => slot.day === day.id && yourKeys.has(slotKey(slot))).map((slot) => slot.startHour).sort((a, b) => a - b),
  })).filter(({ hours }) => hours.length > 0)
  if (byDay.length === 0) return null
  const sameHours = byDay.every(({ hours }) => clock(hours) === clock(byDay[0].hours))
  return sameHours ? `${byDay.map(({ day }) => day).join(' & ')} · ${clock(byDay[0].hours)}` : byDay.map(({ day, hours }) => `${day} ${clock(hours)}`).join('; ')
}

/**
 * The deal between the viewer and this member, as the page's black tile in the side column. With a session already
 * booked, the note leads with that session (Join once it opens) and booking again drops to a quiet link.
 */
export default function ExchangeNote({ profile, theirWeek, yourWeek, onRequest }: ExchangeNoteProps) {
  const { peer, swapType, teachesYou, learnsFromYou, nextSession, hasPendingRequest } = profile
  const now = useNow(30_000)
  const firstName = peer.name.split(' ')[0]
  const isTwoWay = swapType === 'two_way'
  const youLearn = findSkill(peer.teachSkills, teachesYou)
  const theyLearn = findSkill(peer.learnSkills, learnsFromYou)
  const shared = describeShared(theirWeek, yourWeek)
  const canBook = Boolean(youLearn)
  const msToStart = nextSession ? Date.parse(nextSession.startsAt) - now : null
  const isJoinable = nextSession !== null && getJoinState(nextSession, now) === 'open'
  const isSoon = msToStart !== null && msToStart > 0 && msToStart <= SOON_MS

  // Request, not book: the other member still accepts, and the form and its send button say the same.
  const bookLabel = isTwoWay ? 'Request a swap' : 'Request a session'
  const mainAction = hasPendingRequest ? (
    <Link to={`/messages?peer=${peer.id}`} className={getButtonClasses('onNext')}>View your request</Link>
  ) : nextSession ? (
    isJoinable ? (
      <JoinMeetingButton session={nextSession} now={now} variant="onNext" partnerName={firstName} />
    ) : (
      <Link to="/sessions" className={getButtonClasses('onNext')}>View in Sessions</Link>
    )
  ) : (
    <Button variant="onNext" onClick={onRequest} disabled={!canBook}>{bookLabel}</Button>
  )

  return (
    <section aria-labelledby="exchange-heading" className="rounded-[14px] bg-next p-5 text-[14px] text-white/75 sm:p-6">
      <h2 id="exchange-heading" className="text-[13px] text-white/60">Your exchange with {firstName}</h2>
      {/* The swap said as one line ("Spanish for Python, with Bea"), then the terms. */}
      <p className="mt-1.5 text-lg font-medium text-balance text-white">
        {!youLearn ? `${firstName} hasn't listed a skill you want yet` : isTwoWay && theyLearn ? `${youLearn.skill.name} for ${theyLearn.skill.name}, with ${firstName}` : `Learning ${youLearn.skill.name} from ${firstName}`}
      </p>
      <p className="mt-1 text-pretty">
        {youLearn && <>{firstName} is {PROFICIENCY_LABELS[youLearn.proficiency].toLowerCase()} · </>}
        {isTwoWay && theyLearn ? <>1 h ↔ 1 h two-way swap · {firstName} learns {theyLearn.skill.name} from you</> : <>1 h one-way session · Nothing owed back. They decide on your record.</>}
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
        {mainAction}
        {nextSession && (
          <p className="text-[13px]">
            {isJoinable ? 'Open now' : isSoon ? `Starts in ${Math.ceil(msToStart / 60_000)} min` : 'Next session'}
            {' · '}<span className="figures text-white">{formatSlotDateTime(nextSession.startsAt)}</span>
          </p>
        )}
      </div>

      <div className="mt-5 border-t border-white/15 pt-4 text-[13px]">
        <p className="text-pretty">{shared ? <>You're both free <span className="figures text-white">{shared}</span></> : 'No shared hours yet'}</p>
        {nextSession && !hasPendingRequest && (
          <button type="button" onClick={onRequest} disabled={!canBook} className="mt-1 inline-flex min-h-11 items-center rounded font-medium text-white underline underline-offset-3 outline-none hover:text-white/80 focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60 lg:min-h-9">
            Request another session
          </button>
        )}
      </div>
    </section>
  )
}
