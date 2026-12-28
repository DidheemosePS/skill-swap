import { useState } from 'react'
import { Link } from 'react-router-dom'
import AlertBanner from '../components/common/AlertBanner'
import { getButtonClasses } from '../components/common/buttonStyles'
import HairlineSection from '../components/common/HairlineSection'
import EmptyState from '../components/common/EmptyState'
import CancelSessionModal from '../components/schedule/CancelSessionModal'
import HistoryStatement from '../components/schedule/HistoryStatement'
import EndedRow from '../components/schedule/EndedRow'
import ReviewModal from '../components/schedule/ReviewModal'
import SessionAgenda from '../components/schedule/SessionAgenda'
import SettleSessionDialogs from '../components/schedule/SettleSessionDialogs'
import SettlingActions from '../components/schedule/SettlingActions'
import type { SettleStep } from '../components/schedule/SettlingDrawer'
import { useCurrentUser } from '../hooks/useAuth'
import { useSessionsPage } from '../hooks/useSessionsPage'
import { useChatEvents } from '../hooks/useWebSocket'
import type { SessionDetail } from '../types'
import { canOfferAlternatives, getHistoryTotals, isLateCancel } from '../utils/sessions'
import { SessionsSkeleton } from '../components/common/pageSkeletons'
import { useToast } from '../hooks/useToast'

// Said with the outcome, since the row it came from moves to History. Late, it goes on the member's record.
function cancelledMessage({ startsAt }: SessionDetail, now: number) {
  return `Session cancelled.${isLateCancel(startsAt, now) ? ' It counts as a late cancel on your record.' : ''}`
}

type Dialog = { kind: 'cancel' | 'reschedule' | 'review'; session: SessionDetail }

// History grows forever; the latest few answer "what happened lately", the rest wait behind one button.
const HISTORY_SHOWN = 5

/**
 * Everything in view at once: the agenda of what's coming on the left (the session starting now joins from its
 * own row), and beside it what just ended (settling, or with an admin) above the history. No visible title: the
 * nav names the page. Phones stack the side column under the agenda.
 */
export default function SessionsPage() {
  const { id: myId } = useCurrentUser()
  const page = useSessionsPage()
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [settle, setSettle] = useState<{ session: SessionDetail; step: SettleStep } | null>(null)
  const toast = useToast()
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)
  // A request accepted elsewhere adds a session here without a reload.
  useChatEvents(page.retry)

  // Any action here can change the list, so it reloads, and the toast says what happened.
  function done(message: string) {
    setDialog(null)
    setSettle(null)
    toast.success(message)
    page.retry()
  }

  const totals = getHistoryTotals(page.history, myId)
  const ended = [...page.settling, ...page.checking]
  const hasSide = ended.length > 0 || page.history.length > 0
  const bookedCount = page.agenda.filter((item) => item.kind === 'booked').length
  const agendaMeta = page.agenda.length > 0 && <><span className="figures">{bookedCount}</span> booked · <span className="figures">{page.agenda.length - bookedCount}</span> requested</>
  const isEmpty = page.hasLoaded && page.requestsSettled && !page.settling.length && !page.agenda.length && !page.checking.length && !page.history.length

  return (
    <>
      <title>Sessions · Skill Swap</title>
      <main id="main" tabIndex={-1} className="page-x py-6 outline-none sm:py-8">
        <h1 className="sr-only">Sessions</h1>
        {page.status === 'error' && <div className="mb-6"><AlertBanner message="We couldn't load your sessions." onRetry={page.retry} /></div>}
        {!page.hasLoaded && page.status === 'loading' && (
          <div role="status" aria-label="Loading sessions"><SessionsSkeleton /></div>
        )}
        {/* Said above the agenda, so it shows even when there are no sessions to put it under. */}
        {page.requestsFailed && <p role="status" className="mb-6 text-sm text-muted">Requests didn't load. <button type="button" onClick={page.retry} className="font-medium text-accent-strong hover:underline">Try again</button></p>}
        {isEmpty && (
          <EmptyState icon="calendar" title="No sessions yet" description="Booked sessions show here." action={<Link to="/explore" className={getButtonClasses('secondary')}>Explore members</Link>} />
        )}

        {page.hasLoaded && !isEmpty && (
          <div className={`grid items-start gap-12 ${hasSide ? 'lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-14' : ''}`}>
            <HairlineSection id="coming-up" title="Coming up" meta={agendaMeta}>
              {page.agenda.length > 0 ? (
                <SessionAgenda
                  items={page.agenda}
                  now={page.now}
                  imminentId={page.imminent?.id ?? null}
                  onReschedule={(session) => setDialog({ kind: 'reschedule', session })}
                  onCancel={(session) => setDialog({ kind: 'cancel', session })}
                />
              ) : (
                <p className="py-8 text-sm text-muted">Nothing booked. <Link to="/explore" className="font-medium text-ink underline underline-offset-3 hover:text-accent-strong">Find someone to swap with</Link></p>
              )}
            </HairlineSection>

            {hasSide && (
              <aside aria-label="Ended sessions" className="flex flex-col gap-10">
                {/* Optional moves only: each settles on its own 24 hours after it ends; a concern waits on an admin. */}
                {ended.length > 0 && (
                  <HairlineSection id="just-ended" title="Just ended" meta="final after 24 h">
                    <ul>
                      {ended.map((session) => {
                        const first = session.partner.name.split(' ')[0]
                        return (
                          <EndedRow
                            key={session.id}
                            session={session}
                            now={page.now}
                            action={session.status === 'awaiting_settlement' && <SettlingActions iConfirmed={session.confirmedBy.includes(myId)} partnerFirstName={first} onOpen={(step) => setSettle({ session, step })} />}
                          />
                        )
                      })}
                    </ul>
                  </HairlineSection>
                )}

                {page.history.length > 0 && (
                  <HairlineSection id="history" title="Past" meta={<><span className="figures">{totals.taught}</span> taught · <span className="figures">{totals.learned}</span> learned</>}>
                    <HistoryStatement
                      sessions={isHistoryOpen ? page.history : page.history.slice(0, HISTORY_SHOWN)}
                      onReview={(session) => setDialog({ kind: 'review', session })}
                      footer={page.history.length > HISTORY_SHOWN && (
                        <button type="button" onClick={() => setIsHistoryOpen(!isHistoryOpen)} className="mt-1 inline-flex min-h-11 items-center rounded text-sm font-medium text-ink underline underline-offset-3 outline-none hover:text-accent-strong focus-visible:ring-2 focus-visible:ring-accent">
                          {isHistoryOpen ? 'Show fewer' : <>Show all · <span className="figures">{page.history.length - HISTORY_SHOWN}</span> more</>}
                        </button>
                      )}
                    />
                  </HairlineSection>
                )}
              </aside>
            )}
          </div>
        )}
      </main>

      {(dialog?.kind === 'cancel' || dialog?.kind === 'reschedule') && (
        <CancelSessionModal
          key={dialog.session.id}
          session={dialog.session}
          mode={dialog.kind}
          canOfferTimes={canOfferAlternatives(dialog.session, myId)}
          onClose={() => setDialog(null)}
          onDone={() => done(dialog.kind === 'cancel' ? cancelledMessage(dialog.session, Date.now()) : `New times sent to ${dialog.session.partner.name.split(' ')[0]}. The old time is free; it's booked again once they pick one.`)}
        />
      )}
      {dialog?.kind === 'review' && (
        <ReviewModal session={dialog.session} onClose={() => setDialog(null)} onSubmitted={() => done(`Thanks. Your review of ${dialog.session.partner.name.split(' ')[0]} is posted.`)} />
      )}
      {/* The same settle-then-rate flow the dashboard and Messages run. */}
      <SettleSessionDialogs session={settle?.session ?? null} step={settle?.step ?? 'confirm'} onClose={() => setSettle(null)} onSettled={done} />
    </>
  )
}
