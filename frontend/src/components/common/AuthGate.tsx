import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import AlertBanner from './AlertBanner'
import RouteSkeleton from './RouteSkeleton'

/**
 * Decides what every route shows before its page: a loader, a redirect to /login, or a redirect that
 * keeps members and onboarding in step. Pages behind it can rely on a signed-in, onboarded member.
 */
export default function AuthGate({ children }: { children: ReactNode }) {
  const { user, status, signedOutOnPurpose, refresh } = useAuth()
  const { pathname, search } = useLocation()
  const isOnboardingRoute = pathname === '/onboarding'

  // Only the first load blocks the app; later refetches keep the current member on screen.
  if (!user) {
    // The wanted URL rides along in router state, so /login can send the member back after sign-in.
    // A deliberate sign-out has no wanted page, so the next sign-in starts from the dashboard.
    if (status === 'signed_out') return <Navigate to="/login" replace state={signedOutOnPurpose ? undefined : { from: `${pathname}${search}` }} />
    if (status === 'error') {
      return (
        <main className="mx-auto max-w-md px-4 py-16">
          <AlertBanner message="We couldn't load your account." onRetry={refresh} />
        </main>
      )
    }
    return <RouteSkeleton pathname={pathname} />
  }

  // A new member finishes onboarding before anything else, and an onboarded one never sees it again.
  if (!user.isOnboarded && !isOnboardingRoute) return <Navigate to="/onboarding" replace />
  if (user.isOnboarded && isOnboardingRoute) return <Navigate to="/dashboard" replace />
  return children
}
