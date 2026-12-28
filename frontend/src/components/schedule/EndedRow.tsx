import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { SessionDetail } from '../../types'
import SessionOutcomeNote from '../cards/SessionOutcomeNote'
import Avatar from '../common/Avatar'
import StatusChip from '../common/StatusChip'

interface EndedRowProps {
  session: SessionDetail
  now: number
  // Confirm now and Raise a concern while it settles; nothing while an admin reviews it.
  action?: ReactNode
}

/**
 * A session that has ended but isn't closed yet, as one hairline row: who and what, its state as a chip
 * (Settling, or Reviewing while an admin decides), the outcome in a sentence, then the optional moves.
 */
export default function EndedRow({ session, now, action }: EndedRowProps) {
  const first = session.partner.name.split(' ')[0]
  const isReview = session.status === 'disputed'
  return (
    <li className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 border-b border-line py-4">
      <Avatar name={session.partner.name} url={session.partner.avatarUrl} size="xs" />
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link to={`/user/${session.partner.id}`} className="rounded text-[15px] font-semibold text-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent">{session.skillName} with {first}</Link>
          <StatusChip tone={isReview ? 'review' : 'waiting'} label={isReview ? 'Reviewing' : 'Settling'} />
        </p>
        <div className="text-[14px] text-pretty text-muted [&>p]:mt-0.5">
          <SessionOutcomeNote session={session} now={now} />
        </div>
        {action && <div className="mt-2">{action}</div>}
      </div>
    </li>
  )
}
