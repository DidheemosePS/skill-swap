import { useState } from 'react'
import type { AsyncStatus } from '../../hooks/useAsyncData'
import type { DirectoryMember, ExploreDeal, ExploreFilters } from '../../types'
import { SORT_OPTIONS } from '../../utils/exploreFilters'
import ActiveFilters from '../common/ActiveFilters'
import AlertBanner from '../common/AlertBanner'
import SwapRequestModal from '../schedule/SwapRequestModal'
import MemberBoardEmpty from './MemberBoardEmpty'
import MemberGrid from './MemberGrid'
import { ExploreResultsSkeleton } from '../common/pageSkeletons'

interface MemberBoardProps {
  members: DirectoryMember[] | null
  status: AsyncStatus
  onRetry: () => void
  filters: ExploreFilters
  onChange: (changes: Partial<ExploreFilters>) => void
  onClearSearch: () => void
  hasActiveFilters: boolean
  onClearFilters: () => void
}

// Two-way swaps first (both sides gain), then one-way sessions; each group says its deal once.
const SECTIONS: { deal: ExploreDeal; title: string }[] = [
  { deal: 'two_way', title: 'Two-way swaps' },
  { deal: 'one_way', title: 'One-way sessions' },
]

// One row of four on a wide screen per section before "See all".
const PREVIEW = 4

export default function MemberBoard({ members, status, onRetry, filters, onChange, onClearSearch, hasActiveFilters, onClearFilters }: MemberBoardProps) {
  // Booking happens here, over the board, so finding someone and asking for a time is one step.
  const [booking, setBooking] = useState<DirectoryMember | null>(null)

  if (status === 'error') return <AlertBanner message="We couldn't load the directory." onRetry={onRetry} />

  // Skeletons only on the first load. Later searches dim the current results instead,
  // so the board doesn't blank out and jump on every change.
  if (members === null) {
    return (
      <div role="status" aria-label="Loading members"><ExploreResultsSkeleton /></div>
    )
  }

  const isRefreshing = status === 'loading'
  const search = filters.skill
  // Recommended groups by deal; any other sort is a ranking across everyone, so it gets one list
  // where each row's stub still carries its deal.
  const isRanked = filters.sort !== 'recommended'
  // Each group's deal in one line under its heading.
  const notes: Record<ExploreDeal, string> = {
    two_way: 'They want something you teach',
    one_way: 'They teach what you want, nothing owed back',
  }
  const grouped = SECTIONS.map((section) => ({ ...section, rows: members.filter((member) => member.deal === section.deal) }))

  // With both deals showing, each section previews a few people and links to its own full list, so a long run of
  // two-way swaps never buries the one-way section below it.
  const isPreview = filters.type === 'all'
  const filtersKey = JSON.stringify(filters)
  const rankLabel = SORT_OPTIONS.find((option) => option.value === filters.sort)?.label.toLowerCase()

  return (
    <section id="results" tabIndex={-1} aria-label="Members" aria-busy={isRefreshing} className={`outline-none transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
      {/* Sort moved up to the toolbar; the count stays here, said as results change. */}
      <p role="status" className="sr-only">
        {isRefreshing ? 'Searching…' : `${members.length} ${members.length === 1 ? 'person' : 'people'}`}
      </p>
      <ActiveFilters filters={filters} onChange={onChange} onClearSearch={onClearSearch} />

      {members.length === 0 ? (
        <div className="mt-6">
          <MemberBoardEmpty filters={filters} onChange={onChange} hasActiveFilters={hasActiveFilters} onClearFilters={onClearFilters} />
        </div>
      ) : isRanked ? (
        <MemberGrid key={filtersKey} label={`People by ${rankLabel}`} members={members} search={search} onBook={setBooking} />
      ) : (
        grouped.filter((section) => section.rows.length > 0).map((section) => (
          <section key={section.deal} aria-labelledby={`deal-${section.deal}`} className="mt-8 first-of-type:mt-7">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <h2 id={`deal-${section.deal}`} className="text-base font-medium text-ink">{section.title} <span className="figures ml-1 text-[13px] font-normal text-faint">{section.rows.length}</span></h2>
                <span className="text-[13px] text-muted">{notes[section.deal]}</span>
              </div>
              {isPreview && section.rows.length > PREVIEW && (
                <button
                  type="button"
                  onClick={() => {
                    onChange({ type: section.deal === 'two_way' ? '2way' : '1way' })
                    // Back to the top of the results, where the full list now starts.
                    document.getElementById('results')?.scrollIntoView({ block: 'start' })
                  }}
                  className="inline-flex min-h-11 items-center rounded text-sm font-medium text-ink underline underline-offset-3 outline-none hover:text-accent-strong focus-visible:ring-2 focus-visible:ring-accent lg:min-h-9"
                >
                  {/* One span: a flex button drops the space between separate text pieces. */}
                  <span>See all <span className="figures">{section.rows.length}</span></span>
                </button>
              )}
            </div>
            <MemberGrid key={filtersKey} members={isPreview ? section.rows.slice(0, PREVIEW) : section.rows} search={search} onBook={setBooking} />
          </section>
        ))
      )}
      {booking && (
        <SwapRequestModal
          key={booking.user.id}
          offer={{ peer: booking.user, swapType: booking.swapType, teachesYou: booking.teachesYou, learnsFromYou: booking.learnsFromYou }}
          existingSessionAt={booking.nextSessionAt}
          onClose={() => setBooking(null)}
        />
      )}
    </section>
  )
}
