import { useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { useToast } from '../../hooks/useToast'
import { PROVIDER_NAMES } from '../../services/settingsService'
import type { SocialProvider } from '../../types'
import BrandBar from './BrandBar'
import ProviderIcon from './ProviderIcon'

const PROVIDERS: SocialProvider[] = ['google', 'github']

// What the backend's ?error= reasons mean to the member: `state` is a sign-in that expired or was started
// in another tab, google and github are that provider refusing or failing.
const SIGN_IN_ERRORS: Record<string, string> = {
  state: 'That sign-in timed out or was started in another tab. Please try again.',
  google: "We couldn't sign you in with Google. Please try again.",
  github: "We couldn't sign you in with GitHub. Please try again.",
}
const DEFAULT_SIGN_IN_ERROR = "We couldn't sign you in. Please try again."

interface SignInPanelProps {
  // The page to land on after signing in.
  returnTo?: string
  // The reason a real sign-in came back failed (/login?error=...).
  error?: string | null
}

/**
 * The sign-in form, shown by the /login route (LoginPage). Signing in loads the member into the auth
 * context, and LoginPage then redirects — back to the page AuthGate recorded, or to the dashboard. The
 * two provider buttons look the way those buttons look everywhere: white, the provider's own mark,
 * "Continue with".
 */
export default function SignInPanel({ returnTo, error }: SignInPanelProps) {
  const { signIn } = useAuth()
  const [pending, setPending] = useState<SocialProvider | null>(null)
  const toast = useToast()

  async function handleSignIn(provider: SocialProvider) {
    setPending(provider)
    try {
      await signIn(provider, returnTo)
    } catch {
      toast.error("We couldn't sign you in. Please try again.")
      setPending(null)
    }
  }

  return (
    // The app's bar on top (wordmark on the page lines), the panel centred in the space under it.
    <>
    <BrandBar />
    <main className="flex min-h-[calc(100dvh-73px)] flex-col justify-center px-4 py-16 sm:px-8">
      <title>Sign in · Skill Swap</title>
      <div className="mx-auto w-full max-w-sm">
        {/* The board in miniature: four tiles, the black one for what's next. The one picture on the page. */}
        <span aria-hidden="true" className="grid size-12 grid-cols-2 gap-1">
          <span className="rounded-md bg-next" />
          <span className="rounded-md bg-blush" />
          <span className="rounded-md bg-mint" />
          <span className="rounded-md bg-lemon" />
        </span>
        <h1 className="mt-6 text-4xl font-normal text-balance text-ink">Sign in to Skill Swap</h1>
        <p className="mt-2 text-pretty text-muted">Teach what you know, learn what you don't. One hour at a time.</p>
        {error && (
          <p role="alert" className="mt-6 rounded-md bg-danger-soft px-4 py-3 text-sm text-pretty text-danger">
            {SIGN_IN_ERRORS[error] ?? DEFAULT_SIGN_IN_ERROR}
          </p>
        )}

        <div className="mt-8 flex flex-col gap-3">
          {PROVIDERS.map((provider) => (
            <button
              key={provider}
              type="button"
              disabled={pending !== null}
              aria-busy={pending === provider}
              onClick={() => handleSignIn(provider)}
              className="relative inline-flex min-h-12 items-center justify-center rounded-[8px] border border-line bg-surface px-5 text-[15px] font-medium text-ink outline-none transition duration-180 ease-kit hover:-translate-y-px hover:border-muted focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 active:translate-y-px active:scale-[0.985] disabled:cursor-not-allowed disabled:translate-y-0 disabled:opacity-60 motion-reduce:transform-none"
            >
              <span className="absolute left-4"><ProviderIcon provider={provider} /></span>
              {pending === provider ? 'Signing in…' : `Continue with ${PROVIDER_NAMES[provider]}`}
            </button>
          ))}
        </div>

        <p className="mt-6 text-sm text-pretty text-muted">New here? Signing in creates your account. Skill Swap is free.</p>
      </div>
    </main>
    </>
  )
}
