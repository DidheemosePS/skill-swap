import type { ReactNode } from 'react'
import { useCurrentUser } from '../../hooks/useAuth'
import type { SessionDetail } from '../../types'
import { formatSlotDay } from '../../utils/timeSlots'
import Avatar from '../common/Avatar'
import StatusChip from '../common/StatusChip'
import { describeDeal } from './sessionLabels'
import { getSessionStatus } from './sessionStatus'

interface HistoryStatementProps {
  sessions: SessionDetail[]
  onReview: (session: SessionDetail) => void
  // "Show all", under the last row.
  footer?: ReactNode
}

/**
 * Settled sessions as hairline rows: who and what happened, the date, and on the right either the review still
 * owed (the row's one job) or how it ended as a chip, mint when it happened and grey when it didn't.
 */
export default function HistoryStatement({ sessions, onReview, footer }: HistoryStatementProps) {
  const { id: myId } = useCurrentUser()
  return (
    <div>
      <ul aria-label="Past sessions">
        {sessions.map((session) => {
          const status = getSessionStatus(session, session.status, myId).label
          const canReview = session.status === 'completed' && !session.hasMyReview
          const first = session.partner.name.split(' ')[0]
          // Only a session that happened is told in the past tense; a cancelled one says what was planned.
          const what = describeDeal({ partnerName: session.partner.name, skillName: session.skillName, returnSkillName: session.returnSkillName, isTeaching: session.isTeaching }, session.status === 'completed' ? 'past' : session.status === 'cancelled' ? 'called_off' : 'neutral')
          return (
            <li key={session.id} className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-x-3 border-b border-line py-3">
              <Avatar name={session.partner.name} url={session.partner.avatarUrl} size="xs" />
              <div className="min-w-0">
                <p className="text-[14px] text-pretty text-ink">{what}</p>
                <p className="figures text-[12px] text-faint">{formatSlotDay(session.startsAt)}</p>
              </div>
              {canReview ? (
                <button type="button" onClick={() => onReview(session)} className="inline-flex min-h-11 items-center rounded text-[13px] font-medium text-accent-strong underline underline-offset-3 outline-none hover:text-accent focus-visible:ring-2 focus-visible:ring-accent lg:min-h-9">
                  Leave a review<span className="sr-only"> for {first}</span>
                </button>
              ) : (
                <StatusChip tone={session.status === 'completed' ? 'booked' : 'closed'} label={status} />
              )}
            </li>
          )
        })}
      </ul>
      {footer}
    </div>
  )
}
