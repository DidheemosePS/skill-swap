import UnderlineTabs from '../common/UnderlineTabs'
import type { InboxFilter } from './conversationGroups'

interface SearchFieldProps {
  query: string
  onQuery: (query: string) => void
}

/** Finding a thread by person, skill or message, at the top of the list it filters. */
export function ConversationSearchField({ query, onQuery }: SearchFieldProps) {
  return (
    <label role="search" className="flex h-10 w-full items-center gap-2 rounded-[8px] bg-ink/[0.045] px-3 focus-within:ring-2 focus-within:ring-accent">
      <svg aria-hidden="true" viewBox="0 0 20 20" className="size-3.5 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <circle cx="9" cy="9" r="6" />
        <path d="m14 14 4 4" />
      </svg>
      <span className="sr-only">Search conversations</span>
      <input
        type="search"
        value={query}
        onChange={(event) => onQuery(event.target.value)}
        placeholder="Search people or skills"
        className="h-full w-full min-w-0 bg-transparent text-[15px] outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:appearance-none max-sm:text-base"
      />
    </label>
  )
}

interface FiltersProps {
  filter: InboxFilter
  onFilter: (filter: InboxFilter) => void
  // How many conversations each view holds; Unread is the same number the navbar badge shows.
  counts: Record<InboxFilter, number>
}

const VIEWS: { value: InboxFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'needs', label: 'Your turn' },
  { value: 'booked', label: 'Booked' },
  { value: 'unread', label: 'Unread' },
]

/** The views over the list as underlined tabs. Each count sits beside its view; All needs none. */
export function ConversationFilters({ filter, onFilter, counts }: FiltersProps) {
  const tabs = VIEWS.map((view) => ({ ...view, count: view.value === 'all' ? undefined : counts[view.value] }))
  return <UnderlineTabs label="Show" tabs={tabs} value={filter} onChange={onFilter} />
}
