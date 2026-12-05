import type { ReactNode } from 'react'
import type { MemberProfile, TimeSlot, WeeklyAvailability } from '../../types'
import HairlineSection from '../common/HairlineSection'
import AvailabilityGrid from '../schedule/AvailabilityGrid'
import ProfileHeader from './ProfileHeader'
import ReviewCard from './ReviewCard'
import SkillMatrix from './SkillMatrix'

interface ProfileDetailsProps {
  profile: MemberProfile
  // The exchange note, under who they are in the side column.
  exchange: ReactNode
  // Their hours and the viewer's, both already in the viewer's timezone.
  theirWeek: WeeklyAvailability
  yourWeek: WeeklyAvailability | null
  // Starts a booking at a both-free hour tapped on the grid.
  onPickSlot?: (slot: TimeSlot) => void
}

const weeksShareHours = (theirs: WeeklyAvailability, yours: WeeklyAvailability) =>
  theirs.slots.some((slot) => yours.slots.some((other) => other.day === slot.day && other.startHour === slot.startHour))

export default function ProfileDetails({ profile, exchange, theirWeek, yourWeek, onPickSlot }: ProfileDetailsProps) {
  const { peer: user, isSelf, reviews, swapType, teachesYou, learnsFromYou } = profile
  const firstName = user.name.split(' ')[0]
  // A one-way offer lists every skill they teach as learnable, so only a two-way swap marks real matches.
  const isTwoWay = swapType === 'two_way'

  return (
    <>
      {isSelf && <p className="mb-6 rounded-lg bg-ink/[0.045] p-3 text-sm text-ink">How others see your profile.</p>}
      {/* Who they are and the deal stay in view in a side column while the details scroll beside them (under the
          72px bar). Phones stack it all: the person, the deal, then About, hours and reviews. */}
      <div className="grid gap-10 lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start lg:gap-16">
        <aside aria-label={`About ${firstName}`} className="flex flex-col gap-6 lg:sticky lg:top-24">
          <ProfileHeader user={user} isSelf={isSelf} />
          {exchange}
        </aside>

        <div className="flex flex-col gap-10">
          <HairlineSection id="about-heading" title="About">
            {user.bio && <p className="mt-4 max-w-[62ch] text-pretty text-ink">{user.bio}</p>}
            <div className="mt-5">
              <SkillMatrix
                teachSkills={user.teachSkills}
                learnSkills={user.learnSkills}
                teachesYou={isTwoWay ? teachesYou : []}
                learnsFromYou={isSelf ? [] : learnsFromYou}
              />
            </div>
          </HairlineSection>

          <HairlineSection id="hours-heading" title={isSelf ? 'Weekly hours' : 'When you can meet'} meta={`your time · ${theirWeek.timezone}`}>
            {user.availability.slots.length === 0 ? (
              <p className="py-6 text-sm text-muted">{isSelf ? 'You haven’t' : `${firstName} hasn’t`} added any weekly hours yet.</p>
            ) : (
              <>
                {yourWeek && (
                  <ul aria-label="Key" className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
                    {/* Only the states this grid shows, so the key never lists one that isn't there. */}
                    {weeksShareHours(theirWeek, yourWeek) && (
                      <li className="flex items-center gap-1.5"><span aria-hidden="true" className="relative size-3 rounded-sm bg-accent"><span className="absolute top-1/2 left-1/2 size-1 -translate-1/2 rounded-full bg-white" /></span>Both free</li>
                    )}
                    <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-3 rounded-sm bg-mint" />Only {firstName}</li>
                    <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-3 rounded-sm outline-[1.5px] outline-dashed -outline-offset-2 outline-muted" />Only you</li>
                    <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-3 rounded-sm border border-line bg-next-soft" />Neither</li>
                  </ul>
                )}
                <div className="mt-3">
                  <AvailabilityGrid availability={theirWeek} overlay={yourWeek ? { availability: yourWeek, theirName: firstName } : undefined} onPick={onPickSlot} />
                </div>
                {yourWeek && onPickSlot && weeksShareHours(theirWeek, yourWeek) && <p className="mt-3 text-[13px] text-muted">Pick a both-free hour to book.</p>}
              </>
            )}
          </HairlineSection>

          <HairlineSection
            id="reviews-heading"
            title="Reviews"
            meta={reviews.length > 0 ? <>latest <span className="figures">{reviews.length}</span> of <span className="figures">{user.reviewCount}</span> · all verified</> : undefined}
          >
            {reviews.length === 0 ? (
              <p className="py-6 text-sm text-muted">No reviews yet. They appear here after completed sessions.</p>
            ) : (
              <ul>
                {reviews.map((review) => (
                  <li key={review.id} className="border-b border-line py-4">
                    <ReviewCard review={review} />
                  </li>
                ))}
              </ul>
            )}
          </HairlineSection>
        </div>
      </div>
    </>
  )
}
