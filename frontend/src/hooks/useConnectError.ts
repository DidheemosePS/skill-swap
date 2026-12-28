import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useToast } from './useToast'

// What the backend's /settings?tab=account&error= reasons mean to the member.
const CONNECT_ERRORS: Record<string, string> = {
  taken: 'That account is already connected to another member.',
  provider: 'You already have an account of that kind connected. Disconnect it first to use a different one.',
  session: 'Your session ended before the account was connected. Sign in again and retry.',
  state: 'That connection timed out or was started in another tab. Please try again.',
  google: "We couldn't connect Google. Please try again.",
  github: "We couldn't connect GitHub. Please try again.",
}

/**
 * Shows the reason a connect came back failed, once, then removes `?error=` so a refresh doesn't repeat it.
 * Settings only: sign-in failures land on /login and are shown by SignInPanel.
 */
export function useConnectError() {
  const [searchParams, setSearchParams] = useSearchParams()
  const toast = useToast()
  const reason = searchParams.get('error')

  useEffect(() => {
    if (!reason) return
    toast.error(CONNECT_ERRORS[reason] ?? "We couldn't connect that account. Please try again.")
    setSearchParams((params) => {
      params.delete('error')
      return params
    }, { replace: true })
  }, [reason, setSearchParams, toast])
}
