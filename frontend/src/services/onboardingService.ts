import { mockCurrentUser } from '../data/mockData'
import type { CurrentUser, OnboardingPayload } from '../types'
import { mockRequest } from './mockClient'

// The payload is unused until the real POST, which answers with the updated current user.
export async function completeOnboarding(_payload: OnboardingPayload): Promise<CurrentUser> {
  const { id, name, avatarUrl } = mockCurrentUser
  const result = await mockRequest('onboarding', { id, name, avatarUrl, isOnboarded: true })
  // Like the server, the flag sticks, so a later GET /users/me doesn't send the member back here.
  mockCurrentUser.isOnboarded = true
  return result
}
