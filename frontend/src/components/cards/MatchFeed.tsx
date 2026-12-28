import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { AsyncStatus } from '../../hooks/useAsyncData'
import type { MatchRecommendation, SwapType } from '../../types'
import { isInProgress } from '../../utils/matches'
import AlertBanner from '../common/AlertBanner'
import { RowsSkeleton } from '../common/skeletons'
import UnderlineTabs from '../common/UnderlineTabs'
import MatchFeedEmpty from './MatchFeedEmpty'
import MatchRow from './MatchRow'

interface MatchFeedProps {
  matches: MatchRecommendation[]
  status: AsyncStatus
  onRetry: () => void
  onRequest: (match: MatchRecommendation) => void
  // The top person gets the filled button only when nothing above holds the page's one primary.
  primaryTop: boolean
}

// The Dashboard suggests a few; Explore has everyone.
const MAX_SHOWN = 4

/**
 * New people only (started ones live in the lists beside), one kind at a time: two-way swaps first, one-way
 * sessions one tab away, and Explore at the row's end for everyone else.
 */
export default function MatchFeed({ matches, status, onRetry, onRequest, primaryTop }: MatchFeedProps) {
  const fresh = matches.filter((match) => !isInProgress(match))
  const twoWay = fresh.filter((match) => match.swapType === 'two_way')
  const oneWay = fresh.filter((match) => match.swapType === 'one_way')
  // Opens on whichever kind has people in it, two-way first.
  const [picked, setPicked] = useState<SwapType | null>(null)
  const kind: SwapType = picked ?? (twoWay.length > 0 || oneWay.length === 0 ? 'two_way' : 'one_way')
  const shown = (kind === 'two_way' ? twoWay : oneWay).slice(0, MAX_SHOWN)
  // Counts wait for the first answer, so the tabs never claim 0 while loading.
  const isFirstLoad = status === 'loading' && matches.length === 0

  return (
    <section aria-labelledby="recommended-heading">
      <h2 id="recommended-heading" className="sr-only">People to swap with</h2>
      <UnderlineTabs
        label="People to swap with"
        value={kind}
        onChange={setPicked}
        tabs={[
          { value: 'two_way', label: 'Two-way', count: isFirstLoad ? undefined : twoWay.length },
          { value: 'one_way', label: 'One-way', count: isFirstLoad ? undefined : oneWay.length },
        ]}
        trailing={<Link to="/explore" className="inline-flex min-h-11 items-center rounded text-sm font-medium text-ink underline underline-offset-3 outline-none hover:text-accent-strong focus-visible:ring-2 focus-visible:ring-accent">Explore</Link>}
      />
      {isFirstLoad && <div role="status" aria-label="Loading people to swap with"><RowsSkeleton count={2} /></div>}
      {status === 'error' && <div className="mt-4"><AlertBanner message="We couldn't load people to swap with." onRetry={onRetry} /></div>}
      {status !== 'error' && shown.length > 0 && (
        <ul>
          {shown.map((match, index) => <MatchRow key={match.id} match={match} onRequest={onRequest} isPrimary={primaryTop && index === 0} />)}
        </ul>
      )}
      {status === 'ready' && shown.length === 0 && <MatchFeedEmpty kind={kind} />}
    </section>
  )
}
