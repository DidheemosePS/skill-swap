import { createContext } from 'react'
import type { CurrentUser, SocialProvider } from '../types'

// signed_out is its own state, not an error: it shows the sign-in panel instead of a retry banner.
export type AuthStatus = 'loading' | 'ready' | 'signed_out' | 'error'

export interface AuthContextValue {
  user: CurrentUser | null
  status: AuthStatus
  /** True after the member chose to sign out, so AuthGate doesn't remember the page they left as a return trip. */
  signedOutOnPurpose: boolean
  refresh: () => void
  updateUser: (changes: Partial<CurrentUser>) => void
  signIn: (provider: SocialProvider, returnTo?: string) => Promise<void>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
