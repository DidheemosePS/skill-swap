import type { MemberRecord } from './record'
import type { User } from './user'

export type SwapType = 'two_way' | 'one_way'

export interface Match {
  id: string
  peerId: string
  swapType: SwapType
  // Match percentage, 0-100.
  score: number
  // Skills the peer can teach the current user.
  teachesYou: string[]
  // Skills the current user can teach the peer; empty for a one-way match.
  learnsFromYou: string[]
}

// What a member can do with this peer. Both the feed and the profile page book from this shape.
export interface SwapOffer {
  peer: User
  swapType: SwapType
  teachesYou: string[]
  learnsFromYou: string[]
}

// A match joined with what its feed card shows, so the feed needs only one request.
export interface MatchRecommendation extends Match {
  peer: User
  hasPendingRequest: boolean
  // Who sent the pending request, so the dashboard knows whose turn it is.
  pendingRequestFrom: 'me' | 'them' | null
  // The pending request itself, so the dashboard can accept, decline or withdraw it in place.
  // awaitingMe is true when the other member proposed the current times, so it's the member's turn.
  pendingRequest: { id: string; proposedSlots: string[]; skillName: string | null; awaitingMe: boolean; requesterRecord: MemberRecord } | null
  nextSessionAt: string | null
}
