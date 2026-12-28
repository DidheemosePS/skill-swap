import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { AsyncStatus } from '../../hooks/useAsyncData'
import type { MatchRecommendation, SessionDetail } from '../../types'
import AlertBanner from '../common/AlertBanner'
import Button from '../common/Button'
import RecordLine from '../common/RecordLine'
import { RowsSkeleton } from '../common/skeletons'
import UnderlineTabs from '../common/UnderlineTabs'
import SettlingActions from '../schedule/SettlingActions'
import type { SettleStep } from '../schedule/SettlingDrawer'
import { getSettlingLine } from '../schedule/settlingCopy'
import type { InboxItem } from './inboxItems'
import TurnRow from './TurnRow'

type View = 'you' | 'settling' | 'theirs'

interface TurnListProps {
  status: AsyncStatus
  onRetry: () => void
  needs: InboxItem[]
  settling: SessionDetail[]
  waiting: InboxItem[]
  myId: string
  now: number
  // The first reply gets the filled button, unless a session starting soon already holds the page's one primary.
  primaryFirst: boolean
  onOpenRequest: (match: MatchRecommendation) => void
  onSettle: (session: SessionDetail, step: SettleStep) => void
}

const EMPTY: Record<View, string> = {
  you: 'Nothing waits on you. New requests show here.',
  settling: 'No sessions settling. Finished ones wait here for 24 hours.',
  theirs: 'Nothing waits on anyone else.',
}
const quietLink = 'inline-flex min-h-11 items-center rounded text-sm font-medium text-ink underline underline-offset-3 outline-none hover:text-accent-strong focus-visible:ring-2 focus-visible:ring-accent lg:min-h-9'

/**
 * The work, in three views: replies owed (Your turn), finished sessions settling on their own, and what waits on
 * other people. Settling is its own view because nothing there is owed, so Your turn matches the header's count.
 * It opens on the first view with something in it.
 */
export default function TurnList({ status, onRetry, needs, settling, waiting, myId, now, primaryFirst, onOpenRequest, onSettle }: TurnListProps) {
  const [picked, setPicked] = useState<View | null>(null)
  const view: View = picked ?? (needs.length > 0 ? 'you' : settling.length > 0 ? 'settling' : waiting.length > 0 ? 'theirs' : 'you')
  const isFirstLoad = status === 'loading' && needs.length + settling.length + waiting.length === 0
  const shown = { you: needs.length, settling: settling.length, theirs: waiting.length }[view]

  return (
    <section aria-label="Your turn, settling and their turn">
      <UnderlineTabs
        label="Show"
        value={view}
        onChange={setPicked}
        tabs={[
          { value: 'you', label: 'Your turn', count: needs.length },
          { value: 'settling', label: 'Settling', count: settling.length },
          { value: 'theirs', label: 'Their turn', count: waiting.length },
        ]}
      />
      {isFirstLoad && <div role="status" aria-label="Loading"><RowsSkeleton count={3} /></div>}
      {status === 'error' && <div className="mt-4"><AlertBanner message="We couldn't load your requests and sessions." onRetry={onRetry} /></div>}
      {status !== 'error' && !isFirstLoad && shown === 0 && <p className="py-8 text-sm text-muted">{EMPTY[view]}</p>}
      {status !== 'error' && (
        <ul>
          {view === 'you' && needs.map((item, index) => item.action.kind === 'request' && (
            <TurnRow
              key={item.key} name={item.name} peerId={item.peerId} avatarUrl={item.avatarUrl} title={item.name} line={item.line}
              detail={item.action.match.pendingRequest && <RecordLine record={item.action.match.pendingRequest.requesterRecord} className="mt-1 text-[12px]" />}
              action={<Button variant={primaryFirst && index === 0 ? 'primary' : 'secondary'} onClick={() => item.action.kind === 'request' && onOpenRequest(item.action.match)} className="lg:min-h-9 lg:px-4">Reply<span className="sr-only"> to {item.name}</span></Button>}
            />
          ))}
          {view === 'settling' && settling.map((session) => {
            const first = session.partner.name.split(' ')[0]
            return (
              <TurnRow
                key={session.id} name={session.partner.name} peerId={session.partner.id} avatarUrl={session.partner.avatarUrl}
                title={`${session.skillName} with ${first}`} line={getSettlingLine(session, now)}
                action={<SettlingActions iConfirmed={session.confirmedBy.includes(myId)} partnerFirstName={first} onOpen={(step) => onSettle(session, step)} />}
              />
            )
          })}
          {view === 'theirs' && waiting.map((item) => (
            <TurnRow
              key={item.key} name={item.name} peerId={item.peerId} avatarUrl={item.avatarUrl} title={item.name} line={item.line}
              action={item.action.kind === 'link'
                ? <Link to={item.action.to} className={quietLink}>{item.action.label}<span className="sr-only"> for {item.name}</span></Link>
                : <button type="button" onClick={() => item.action.kind === 'request' && onOpenRequest(item.action.match)} className={quietLink}>{item.action.label}<span className="sr-only"> for {item.name}</span></button>}
            />
          ))}
        </ul>
      )}
    </section>
  )
}
