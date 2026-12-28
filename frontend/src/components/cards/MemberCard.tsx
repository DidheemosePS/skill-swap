import { Link } from 'react-router-dom'
import type { DirectoryMember, UserSkill } from '../../types'
import { skillNameKey } from '../../utils/skills'
import { formatSlotDateTime } from '../../utils/timeSlots'
import Avatar from '../common/Avatar'
import { getButtonClasses } from '../common/buttonStyles'
import ReliableBadge from '../common/ReliableBadge'
import StarRating from '../common/StarRating'

interface MemberCardProps {
  member: DirectoryMember
  // The searched skill, so the card names it when this member teaches it.
  search: string
  onBook: (member: DirectoryMember) => void
}

// The skills that make the deal: shared ones first, else the searched one, else their first listed.
function pick(skills: UserSkill[], ids: string[], search = '') {
  const key = skillNameKey(search)
  const shared = skills.filter(({ skill }) => ids.includes(skill.id) || (key !== '' && skillNameKey(skill.name).includes(key)))
  return (shared.length > 0 ? shared : skills.slice(0, 1)).map(({ skill }) => skill.name).join(', ')
}

const button = getButtonClasses('secondary', 'lg:min-h-9 lg:px-4')
const tag = 'self-start rounded-[8px] px-2.5 py-1 text-[13px]'

/**
 * A person on Explore as one cell of the people grid (no box; the grid's hairlines part the cells): the face, name
 * and line (which open their profile), the trade as a small tag (mint for a two-way swap, peach for a one-way
 * session), then the rating and the one thing to do next: Book a session, Book another (with the booked one named
 * above it), or View request when one is already open between you.
 */
export default function MemberCard({ member, search, onBook }: MemberCardProps) {
  const { user, deal, hasPendingRequest, nextSessionAt, teachesYou, learnsFromYou } = member
  const firstName = user.name.split(' ')[0]
  const theirs = pick(user.teachSkills, teachesYou, search)

  return (
    <li className="flex flex-col gap-3 border-r border-b border-line px-5 py-6">
      <Link to={`/user/${user.id}`} className="group -m-1.5 flex flex-col gap-3 rounded-xl p-1.5 outline-none focus-visible:ring-2 focus-visible:ring-accent">
        <Avatar name={user.name} url={user.avatarUrl} size="lg" />
        <span className="min-w-0">
          <h3 className="text-base font-semibold text-ink underline-offset-3 group-hover:underline">{user.name}</h3>
          <span className="block text-[14px] text-pretty text-muted">{user.headline}</span>
        </span>
      </Link>
      {deal === 'two_way' ? (
        <p className={`${tag} bg-mint text-[#17673f]`}>Your <b className="font-medium">{pick(user.learnSkills, learnsFromYou)}</b> for their <b className="font-medium">{theirs}</b></p>
      ) : (
        <p className={`${tag} bg-peach text-[#7a4210]`}>Learn <b className="font-medium">{theirs}</b><span className="sr-only">, one-way, nothing owed back</span></p>
      )}
      {(user.isReliable || (nextSessionAt && !hasPendingRequest)) && (
        <div className="-my-2 flex flex-wrap items-center gap-x-3 text-[13px] text-muted">
          {nextSessionAt && !hasPendingRequest && (
            <span>Booked <span className="figures text-ink">{formatSlotDateTime(nextSessionAt)}</span> · <Link to="/sessions" className="rounded font-medium text-ink underline underline-offset-3 outline-none hover:text-accent-strong focus-visible:ring-2 focus-visible:ring-accent">See it</Link></span>
          )}
          {user.isReliable && <ReliableBadge />}
        </div>
      )}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pt-1">
        <StarRating rating={user.rating} reviewCount={user.reviewCount} completedSessions={user.completedSessions} />
        {hasPendingRequest ? (
          <Link to={`/messages?peer=${user.id}`} className="inline-flex min-h-11 items-center rounded text-sm font-medium text-ink underline underline-offset-3 outline-none hover:text-accent-strong focus-visible:ring-2 focus-visible:ring-accent lg:min-h-9">View request<span className="sr-only"> with {firstName}</span></Link>
        ) : (
          <button type="button" onClick={() => onBook(member)} className={button}>
            {nextSessionAt ? 'Book another' : 'Book a session'}<span className="sr-only"> with {firstName}</span>
          </button>
        )}
      </div>
    </li>
  )
}
