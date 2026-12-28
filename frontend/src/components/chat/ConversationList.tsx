import type { KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import type { AsyncStatus } from '../../hooks/useAsyncData'
import { useNow } from '../../hooks/useNow'
import type { ConversationSummary } from '../../types'
import { formatRelativeTime } from '../../utils/relativeTime'
import AlertBanner from '../common/AlertBanner'
import Avatar from '../common/Avatar'
import { getButtonClasses } from '../common/buttonStyles'
import EmptyState from '../common/EmptyState'
import StatusChip from '../common/StatusChip'
import { getConversationGroup, getConversationStatus, getMatchReason } from './conversationGroups'
import type { ConversationGroup } from './conversationGroups'
import { ConversationRowsSkeleton } from '../common/pageSkeletons'

interface ConversationListProps {
  conversations: ConversationSummary[] | null
  status: AsyncStatus
  onRetry: () => void
  selectedId: string | null
  // True when search or the Your turn filter hid everything, so the empty state says so.
  isFiltered: boolean
  onClearFilter: () => void
  // The search text, so a row matched by a skill can say which one.
  query: string
}

const ORDER: ConversationGroup[] = ['needs', 'booked', 'waiting', 'other']

/**
 * The people you talk with, as the rows of the landing page's app window: face, name over the last message,
 * then one status chip and the age. Deals and session details live in the open thread, where they can be acted on.
 */
export default function ConversationList({ conversations, status, onRetry, selectedId, isFiltered, onClearFilter, query }: ConversationListProps) {
  // Ticks so a session that ends while the page is open leaves "Booked" on its own.
  const now = useNow(60_000)

  // The list quietly refetches on every message, so the skeleton only shows on the first load.
  if (conversations === null) {
    if (status === 'error') return <div className="p-4"><AlertBanner message="We couldn't load your conversations." onRetry={onRetry} /></div>
    return (
      <div role="status" aria-label="Loading conversations"><ConversationRowsSkeleton /></div>
    )
  }
  if (conversations.length === 0 && isFiltered) {
    return (
      <div className="p-4">
        <EmptyState
          icon="search"
          title="No conversations match"
          description="Try another name or skill, or show all conversations."
          action={<button type="button" onClick={onClearFilter} className={getButtonClasses('secondary')}>Show all</button>}
        />
      </div>
    )
  }
  if (conversations.length === 0) {
    return (
      <div className="p-4">
        <EmptyState
          icon="chat"
          title="No conversations yet"
          description="Request a session with a member to start chatting."
          action={<Link to="/explore" className={getButtonClasses('secondary')}>Explore members</Link>}
        />
      </div>
    )
  }

  // Still ordered by who acts next (owed replies first), but shown as one list of people: the order does the
  // grouping, so no headings or tags crowd the rows.
  const ordered = ORDER.flatMap((group) => conversations.filter((item) => getConversationGroup(item, now) === group))

  // Arrow keys move between conversations, like a mail list.
  function handleKeyDown(event: KeyboardEvent<HTMLUListElement>) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const links = [...event.currentTarget.querySelectorAll<HTMLAnchorElement>('a[data-conversation]')]
    const index = links.indexOf(document.activeElement as HTMLAnchorElement)
    if (index === -1) return
    event.preventDefault()
    links[Math.min(Math.max(index + (event.key === 'ArrowDown' ? 1 : -1), 0), links.length - 1)]?.focus()
  }

  return (
    <ul aria-label="Conversations" onKeyDown={handleKeyDown} className="-mx-3 lg:mr-0">
      {ordered.map((item) => {
        const { id, peer, unreadCount, lastMessagePreview, lastMessageAt } = item
        const matchReason = getMatchReason(item, query)
        const isUnread = unreadCount > 0
        const status = getConversationStatus(item, now)
        const isSelected = id === selectedId
        return (
          <li key={id} className="border-b border-line">
            <Link
              data-conversation
              to={`/messages?c=${id}`}
              aria-current={isSelected ? 'true' : undefined}
              className={`grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-3 px-3 py-3 outline-none transition-colors duration-180 ease-kit focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset ${isSelected ? 'bg-ink/[0.045]' : 'hover:bg-ink/[0.025]'}`}
            >
              <Avatar name={peer.name} url={peer.avatarUrl} size="sm" />
              {/* Who and where the request stands (name and status chip), then the last message. */}
              <span className="min-w-0">
                <span className="flex min-w-0 items-center gap-2">
                  <span className={`truncate text-[15px] ${isUnread ? 'font-semibold' : 'font-medium'}`}>{peer.name}</span>
                  {status && <StatusChip tone={status.tone} label={status.label} />}
                </span>
                <span className={`mt-0.5 block truncate text-[13px] ${isUnread ? 'font-medium text-ink' : 'text-muted'}`}>
                  {matchReason ? <mark className="rounded-sm bg-accent-soft px-1 text-accent-strong">{matchReason}</mark> : lastMessagePreview}
                </span>
              </span>
              {/* New messages, as messaging apps show them: the time, and under it the unread count in the nav's magenta badge. */}
              <span className="flex flex-col items-end gap-1.5 self-start pt-0.5">
                <span className="text-[12px] whitespace-nowrap text-muted">{formatRelativeTime(lastMessageAt, now)}</span>
                {isUnread && (
                  <span className="figures inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[12px] font-medium text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                    <span className="sr-only"> unread</span>
                  </span>
                )}
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
