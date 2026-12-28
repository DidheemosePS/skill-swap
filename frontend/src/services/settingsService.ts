import { mockConnectedAccounts, mockCurrentUser } from '../data/mockData'
import type { ConnectedAccount, ProfileSettings, SocialProvider } from '../types'
import { API_BASE, ApiError, apiRequest, isRealApi } from './apiClient'
import { mockRequest } from './mockClient'
import { toConnectedAccounts, toSettings, toSettingsBody } from './settingsApi'
import type { ConnectedAccountResponse, SettingsResponse } from './settingsApi'

export const PROVIDER_NAMES: Record<SocialProvider, string> = { github: 'GitHub', google: 'Google' }

/** Disconnecting the last sign-in method would lock the member out. Maps to a 409 from the real API. */
export class LastAccountError extends Error {}

const readSettings = (): ProfileSettings =>
  structuredClone({
    name: mockCurrentUser.name,
    headline: mockCurrentUser.headline,
    bio: mockCurrentUser.bio,
    teachSkills: mockCurrentUser.teachSkills,
    learnSkills: mockCurrentUser.learnSkills,
    availability: mockCurrentUser.availability,
    connectedAccounts: mockConnectedAccounts,
  })

export async function fetchSettings(): Promise<ProfileSettings> {
  if (isRealApi) return toSettings(await apiRequest<SettingsResponse>('/users/me/settings'))
  return mockRequest('settings', readSettings())
}

/**
 * One save for all tabs. The real backend also recalculates the member's matches and open time blocks,
 * while the mock's Explore and profile pages read the same user object, so they update straight away.
 */
export async function saveSettings(settings: ProfileSettings): Promise<ProfileSettings> {
  if (isRealApi) {
    const saved = await apiRequest<SettingsResponse>('/users/me/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(toSettingsBody(settings)),
    })
    return toSettings(saved)
  }
  await mockRequest('save-settings', null)
  const { connectedAccounts, ...profile } = structuredClone(settings)
  Object.assign(mockCurrentUser, profile)
  for (const account of mockConnectedAccounts) {
    account.showOnProfile = connectedAccounts.find((item) => item.provider === account.provider)?.showOnProfile ?? account.showOnProfile
  }
  mockCurrentUser.socialLinks = mockConnectedAccounts
    .filter((account) => account.showOnProfile)
    .map(({ provider, url }) => ({ provider, url }))
  return readSettings()
}

/**
 * Real API: leaves for the provider's sign-in page (GET /auth/{provider}/connect) and comes back to
 * /settings?tab=account, so the promise never settles and the button keeps spinning until the page unloads.
 * Mock: stands in for that round trip.
 */
export async function connectAccount(provider: SocialProvider): Promise<ConnectedAccount[]> {
  if (isRealApi) {
    window.location.assign(`${API_BASE}/auth/${provider}/connect`)
    return new Promise<never>(() => {})
  }
  await mockRequest('connect-account', null)
  if (!mockConnectedAccounts.some((account) => account.provider === provider)) {
    const username = provider === 'google' ? 'alex.sample@example.com' : 'alex-sample'
    // A new account starts hidden, so connecting never publishes anything by surprise.
    mockConnectedAccounts.push({ provider, username, url: `https://example.com/${provider}/alex-sample`, showOnProfile: false })
  }
  return structuredClone(mockConnectedAccounts)
}

/** Removes one sign-in method and returns the ones left. Throws LastAccountError on a 409 (the only account). */
export async function disconnectAccount(provider: SocialProvider): Promise<ConnectedAccount[]> {
  if (isRealApi) {
    try {
      return toConnectedAccounts(await apiRequest<ConnectedAccountResponse[]>(`/users/me/accounts/${provider}`, { method: 'DELETE' }))
    } catch (cause) {
      throw cause instanceof ApiError && cause.status === 409 ? new LastAccountError() : cause
    }
  }
  await mockRequest('connect-account', null)
  const index = mockConnectedAccounts.findIndex((account) => account.provider === provider)
  if (index === -1) return structuredClone(mockConnectedAccounts)
  if (mockConnectedAccounts.length <= 1) throw new LastAccountError()
  mockConnectedAccounts.splice(index, 1)
  mockCurrentUser.socialLinks = mockCurrentUser.socialLinks.filter((link) => link.provider !== provider)
  return structuredClone(mockConnectedAccounts)
}
