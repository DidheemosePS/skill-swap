import { mockCurrentUser } from '../data/mockData'
import type { CurrentUser, SocialProvider } from '../types'
import { API_BASE, apiRequest, isRealApi, UnauthorizedError } from './apiClient'
import { isMockEmpty, mockRequest } from './mockClient'

// Re-exported so callers keep importing it from the auth service.
export { UnauthorizedError }

// GET /users/me as the backend sends it (snake_case, numeric id). Onboarding answers with the same shape.
export interface MeResponse {
  id: number
  name: string
  avatar_url: string | null
  is_onboarded: boolean
}

// Stands in for the session cookie. Persisted so sign-in and sign-out survive a reload, and a first
// visit starts signed out like a real visitor — otherwise the landing page (/) could never be seen,
// since it redirects members to the dashboard. Storage can be blocked (private windows), so reads
// and writes are guarded and the mock then falls back to in-memory state for the visit.
const SESSION_KEY = 'mock-session'
let isSignedIn = false
try {
  isSignedIn = localStorage.getItem(SESSION_KEY) === '1'
} catch {
  /* storage blocked: stay signed out, like a visitor without cookies */
}

function persistSession(signedIn: boolean) {
  isSignedIn = signedIn
  try {
    if (signedIn) localStorage.setItem(SESSION_KEY, '1')
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    /* storage blocked: the in-memory flag still covers this visit */
  }
}

// VITE_MOCK_EMPTY=me starts Alex as a brand-new member, so onboarding can be tried. It's set on the
// shared user, not per response, so finishing onboarding sticks for the rest of the visit.
if (isMockEmpty('me')) mockCurrentUser.isOnboarded = false

/** shortcut: the id stays a string while the mock fixtures use string ids; every type moves to number in Phase 8. */
export const toCurrentUser = (me: MeResponse): CurrentUser => ({ id: String(me.id), name: me.name, avatarUrl: me.avatar_url, isOnboarded: me.is_onboarded })

export async function fetchCurrentUser(): Promise<CurrentUser> {
  if (isRealApi) return toCurrentUser(await apiRequest<MeResponse>('/users/me'))
  const { id, name, avatarUrl, isOnboarded } = mockCurrentUser
  const user = await mockRequest('me', { id, name, avatarUrl, isOnboarded })
  if (!isSignedIn) throw new UnauthorizedError()
  return user
}

/**
 * The real app sends the browser to GET /auth/{provider}/login; after the provider, the backend's callback
 * sets the session cookie and returns the browser to `returnTo`. The mock skips the round trip.
 */
export async function signIn(provider: SocialProvider, returnTo = '/dashboard'): Promise<void> {
  if (isRealApi) {
    // The backend answers 501 for GitHub until it's built; failing here shows a toast instead of a raw error page.
    if (provider === 'github') throw new Error("GitHub sign-in isn't available yet")
    window.location.assign(`${API_BASE}/auth/${provider}/login?return_to=${encodeURIComponent(returnTo)}`)
    // The page is leaving for the provider, so this never settles and the button stays on "Signing in…".
    return new Promise(() => {})
  }
  await mockRequest('sign-in', null)
  persistSession(true)
}

export async function signOut(): Promise<void> {
  if (isRealApi) return apiRequest<void>('/auth/sign-out', { method: 'POST' })
  await mockRequest('sign-out', null)
  persistSession(false)
}
