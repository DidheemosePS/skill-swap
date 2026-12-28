import { Link } from 'react-router-dom'
import type { MatchRecommendation, UserSkill } from '../../types'
import Avatar from '../common/Avatar'
import Button from '../common/Button'
import StarRating from '../common/StarRating'

interface MatchRowProps {
  match: MatchRecommendation
  onRequest: (match: MatchRecommendation) => void
  // Only one button per page is filled, so there's one obvious next step.
  isPrimary: boolean
}

const namesFor = (skills: UserSkill[], ids: string[]) =>
  skills.filter(({ skill }) => ids.includes(skill.id)).map(({ skill }) => skill.name)

/**
 * A person to swap with as one hairline row: face, name and rating, the trade in one sentence, one action.
 * The deal is said in words ("they want your Python", "nothing owed back") rather than a coloured tag.
 */
export default function MatchRow({ match, onRequest, isPrimary }: MatchRowProps) {
  const { peer } = match
  const firstName = peer.name.split(' ')[0]
  const isOneWay = match.swapType === 'one_way'
  const learn = namesFor(peer.teachSkills, match.teachesYou).join(', ')
  const teach = namesFor(peer.learnSkills, match.learnsFromYou).join(', ')

  return (
    <li className="grid grid-cols-[3rem_minmax(0,1fr)] items-center gap-x-3.5 gap-y-2.5 border-b border-line py-4 sm:grid-cols-[3rem_minmax(0,1fr)_auto]">
      <Avatar name={peer.name} url={peer.avatarUrl} size="md" />
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2.5">
          <Link to={`/user/${peer.id}`} className="rounded text-[15px] font-semibold text-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent">{peer.name}</Link>
          <StarRating rating={peer.rating} reviewCount={peer.reviewCount} completedSessions={peer.completedSessions} />
        </p>
        <p className="text-[14px] text-pretty text-muted">
          You learn <b className="font-medium text-ink">{learn}</b>
          {isOneWay ? ', nothing owed back' : <>, they want your <b className="font-medium text-ink">{teach}</b></>}
        </p>
      </div>
      <Button
        variant={isPrimary ? 'primary' : 'secondary'}
        onClick={() => onRequest(match)}
        // Starts with the visible label, so voice control ("click Request session") still finds it.
        aria-label={isOneWay ? `Request session with ${firstName}` : `Request swap with ${firstName}`}
        className="col-start-2 justify-self-start sm:col-start-3 lg:min-h-9 lg:px-4"
      >
        {isOneWay ? 'Request session' : 'Request swap'}
      </Button>
    </li>
  )
}
