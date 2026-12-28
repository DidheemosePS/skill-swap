import { mockCurrentUser, mockMatches, mockUsers } from '../data/mockData'
import type { DirectoryMember, ExploreDeal, ExploreFilters, SwapOffer, User, UserSkill } from '../types'
import { MIN_REVIEWS_FOR_RATING } from '../utils/ratings'
import { skillNameKey } from '../utils/skills'
import { hasPendingRequestWith } from './chatService'
import { mockRequest } from './mockClient'
import { getNextSessionAt } from './sessionService'

const sharedSkillIds = (skills: UserSkill[], wanted: UserSkill[]) =>
  skills.filter(({ skill }) => wanted.some((other) => other.skill.id === skill.id)).map(({ skill }) => skill.id)

/**
 * Two-way needs both sides to teach something the other wants. Anyone else can still be asked for a
 * one-way session, for any skill they teach, with nothing owed back.
 */
export function getSwapOffer(peer: User): SwapOffer {
  const teachesYou = sharedSkillIds(peer.teachSkills, mockCurrentUser.learnSkills)
  const learnsFromYou = sharedSkillIds(peer.learnSkills, mockCurrentUser.teachSkills)
  if (teachesYou.length > 0 && learnsFromYou.length > 0) {
    return { peer, swapType: 'two_way', teachesYou, learnsFromYou }
  }
  const otherSkills = peer.teachSkills.map(({ skill }) => skill.id).filter((id) => !teachesYou.includes(id))
  return { peer, swapType: 'one_way', teachesYou: [...teachesYou, ...otherSkills], learnsFromYou: [] }
}

// The board's sections, decided once per member, the same rule booking uses.
const getDeal = (swapType: SwapOffer['swapType']): ExploreDeal => swapType

const TYPE_DEALS: Record<ExploreFilters['type'], ExploreDeal | null> = { all: null, '2way': 'two_way', '1way': 'one_way' }

const getScore = (member: User) => mockMatches.find((match) => match.peerId === member.id)?.score ?? 0

const SORTERS: Record<ExploreFilters['sort'], (a: User, b: User) => number> = {
  recommended: (a, b) => getScore(b) - getScore(a) || b.rating - a.rating,
  rated: (a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount,
  active: (a, b) => Date.parse(b.lastActiveAt) - Date.parse(a.lastActiveAt),
}

/** The real backend does this filtering behind GET /users. */
export function searchMembers(filters: ExploreFilters): Promise<DirectoryMember[]> {
  const skillKey = skillNameKey(filters.skill)
  const members = mockUsers
    .filter(
      (user) =>
        (!skillKey || user.teachSkills.some(({ skill }) => skillNameKey(skill.name).includes(skillKey))) &&
        // A new member's average isn't shown, so it can't pass a rating filter either.
        (filters.rating === 'any' || (user.reviewCount >= MIN_REVIEWS_FOR_RATING && user.rating >= Number(filters.rating))) &&
        (filters.day === 'any' || user.availability.slots.some((slot) => slot.day === filters.day)) &&
        (!filters.reliable || user.isReliable),
    )
    .sort(SORTERS[filters.sort])
    .map((user) => {
      const swapType = getSwapOffer(user).swapType
      const teachesYou = sharedSkillIds(user.teachSkills, mockCurrentUser.learnSkills)
      const learnsFromYou = sharedSkillIds(user.learnSkills, mockCurrentUser.teachSkills)
      return {
        user,
        swapType,
        deal: getDeal(swapType),
        hasPendingRequest: hasPendingRequestWith(user.id),
        nextSessionAt: getNextSessionAt(user.id),
        teachesYou,
        learnsFromYou,
      }
    })
    .filter(({ deal }) => TYPE_DEALS[filters.type] === null || deal === TYPE_DEALS[filters.type])
  return mockRequest('members', members, [])
}
