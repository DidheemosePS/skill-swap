import { mockCurrentUser } from '../data/mockData'
import type { CurrentUser, OnboardingPayload } from '../types'
import { apiRequest, isRealApi } from './apiClient'
import { toCurrentUser } from './authService'
import type { MeResponse } from './authService'
import { mockRequest } from './mockClient'
import { toRequestSkill } from './skillPayload'

/** POST /users/me/onboarding answers with the updated current user, and 409 when the member already finished. */
export async function completeOnboarding(payload: OnboardingPayload): Promise<CurrentUser> {
  if (isRealApi) {
    const me = await apiRequest<MeResponse>('/users/me/onboarding', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        teach_skills: payload.teachSkills.map(toRequestSkill),
        learn_skills: payload.learnSkills.map(toRequestSkill),
        availability: {
          timezone: payload.availability.timezone,
          slots: payload.availability.slots.map(({ day, startHour }) => ({ day, start_hour: startHour })),
        },
      }),
    })
    return toCurrentUser(me)
  }
  const { id, name, avatarUrl } = mockCurrentUser
  const result = await mockRequest('onboarding', { id, name, avatarUrl, isOnboarded: true })
  // Like the server, the flag sticks, so a later GET /users/me doesn't send the member back here.
  mockCurrentUser.isOnboarded = true
  return result
}
