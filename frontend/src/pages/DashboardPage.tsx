import { useState } from 'react'
import MatchFeed from '../components/cards/MatchFeed'
import DashboardHeader from '../components/common/DashboardHeader'
import { needsYouItems, waitingItems } from '../components/dashboard/inboxItems'
import RecordBand from '../components/dashboard/RecordBand'
import TurnList from '../components/dashboard/TurnList'
import WeekStrip from '../components/dashboard/WeekStrip'
import RequestDialog from '../components/schedule/RequestDialog'
import SettleSessionDialogs from '../components/schedule/SettleSessionDialogs'
import SwapRequestModal from '../components/schedule/SwapRequestModal'
import { useCurrentUser } from '../hooks/useAuth'
import { useDashboard } from '../hooks/useDashboard'
import { useAsyncData } from '../hooks/useAsyncData'
import type { AsyncStatus } from '../hooks/useAsyncData'
import { fetchMyRecord } from '../services/recordService'
import type { MatchRecommendation, SessionDetail } from '../types'
import type { SettleStep } from '../components/schedule/SettlingDrawer'
import WelcomeTour from '../components/common/WelcomeTour'
import { useWelcomeTour } from '../hooks/useWelcomeTour'
import { useToast } from '../hooks/useToast'

// The week and the lists read both sessions and matches, so they share one status: an error in either shows.
const bothStatus = (a: AsyncStatus, b: AsyncStatus): AsyncStatus => (a === 'error' || b === 'error' ? 'error' : a === 'loading' || b === 'loading' ? 'loading' : 'ready')

export default function DashboardPage() {
  const user = useCurrentUser()
  const dashboard = useDashboard()
  const { matches, sessions, imminent } = dashboard
  const record = useAsyncData(fetchMyRecord)
  const [requestMatch, setRequestMatch] = useState<MatchRecommendation | null>(null)
  const tour = useWelcomeTour()
  const [settling, setSettling] = useState<{ session: SessionDetail; step: SettleStep } | null>(null)
  // The pending request open in its dialog, to answer, decline or withdraw.
  const [openRequest, setOpenRequest] = useState<MatchRecommendation | null>(null)
  // Rows move or vanish when an action changes them, so a toast says what happened.
  const toast = useToast()

  // Settling, accepting, declining or withdrawing changes sessions, matches and the record, so all three reload.
  function refreshAll(message: string) {
    toast.success(message)
    sessions.retry()
    matches.retry()
    record.retry()
  }

  function afterSettle(message: string) {
    setSettling(null)
    refreshAll(message)
  }

  const needs = needsYouItems(dashboard.incoming)
  const waiting = waitingItems(dashboard.waitingSessions, dashboard.outgoing)
  const isReady = sessions.status === 'ready' && matches.status === 'ready'

  const workStatus = bothStatus(sessions.status, matches.status)
  const retryWork = () => {
    sessions.retry()
    matches.retry()
  }

  return (
    <>
      <title>Dashboard · Skill Swap</title>
      {/* Your week: the seven days from today on top (today in black), then the work beside people to swap with,
          then the record as one mint band. One filled button at a time: Join, else the first Reply, else the top
          person. Phones stack the halves; the week scrolls sideways. */}
      <main id="main" tabIndex={-1} className="page-x py-6 outline-none sm:py-8">
        <DashboardHeader firstName={user.name.split(' ')[0]} needsCount={isReady ? needs.length : null} />
        <WeekStrip status={workStatus} onRetry={retryWork} now={dashboard.now} upcoming={dashboard.upcoming} incoming={dashboard.incoming} imminent={imminent} onOpenRequest={setOpenRequest} />
        <div className="mt-10 grid items-start gap-10 lg:grid-cols-2 lg:gap-12">
          <TurnList
            status={workStatus}
            onRetry={retryWork}
            needs={needs}
            settling={dashboard.settling}
            waiting={waiting}
            myId={user.id}
            now={dashboard.now}
            primaryFirst={imminent === null}
            onOpenRequest={setOpenRequest}
            onSettle={(session, step) => setSettling({ session, step })}
          />
          <MatchFeed matches={dashboard.feedMatches} status={matches.status} onRetry={matches.retry} onRequest={setRequestMatch} primaryTop={imminent === null && needs.length === 0} />
        </div>
        <RecordBand record={record.data} status={record.status} onRetry={record.retry} profileId={user.id} />
      </main>

      {tour.isOpen && <WelcomeTour onClose={tour.close} />}
      {requestMatch && (
        <SwapRequestModal
          key={requestMatch.id}
          offer={requestMatch}
          existingSessionAt={requestMatch.nextSessionAt}
          onClose={() => setRequestMatch(null)}
        />
      )}
      {openRequest && (
        <RequestDialog
          key={openRequest.id}
          match={openRequest}
          onClose={() => setOpenRequest(null)}
          onDone={(message) => {
            setOpenRequest(null)
            refreshAll(message)
          }}
        />
      )}
      {/* Always mounted, so the rating step can follow a drawer that has already closed. */}
      <SettleSessionDialogs session={settling?.session ?? null} step={settling?.step ?? 'confirm'} onClose={() => setSettling(null)} onSettled={afterSettle} />
    </>
  )
}
