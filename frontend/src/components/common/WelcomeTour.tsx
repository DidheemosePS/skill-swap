import { useEffect, useRef, useState } from 'react'
import { useCurrentUser } from '../../hooks/useAuth'
import Button from './Button'
import SwapPair from './SwapPair'
import { FLOATING_SURFACE, openModal } from './surfaces'

// The four ideas a new member needs, said once, in order. Everything is free; the record is what counts.
const STEPS = [
  { title: 'Swap an hour for an hour', body: 'When you each teach something the other wants, it’s a two-way swap.' },
  { title: 'Or ask for a one-way session', body: 'Anyone can teach you for an hour with nothing owed back. It’s all free.' },
  { title: 'Your record gets you in', body: 'Every request shows what you’ve taught, learned and whether you turn up. People accept on that.' },
  { title: 'It settles itself', body: 'The meeting records who joined, and the outcome is final 24 hours after the session ends. If something went wrong, raise a concern before then.' },
]

/**
 * A short welcome for new members, centred over the dashboard. Esc or Skip ends it; it never comes back
 * on its own (useWelcomeTour), and Settings can replay it.
 */
export default function WelcomeTour({ onClose }: { onClose: () => void }) {
  const me = useCurrentUser()
  const [step, setStep] = useState(0)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const isLast = step === STEPS.length - 1

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog) openModal(dialog)
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="tour-title"
      aria-describedby="tour-body"
      tabIndex={-1}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className={`m-auto w-[calc(100%-2rem)] max-w-md p-7 text-center outline-none backdrop:bg-ink/40 ${FLOATING_SURFACE}`}
    >
      <div className="flex justify-center">
        <SwapPair me={me} partner={{ name: 'Swap Partner', avatarUrl: null }} size="lg" />
      </div>
      <p className="figures mt-5 text-sm text-faint">{step + 1} of {STEPS.length}</p>
      <h2 id="tour-title" className="mt-1 text-2xl font-medium text-balance">{STEPS[step].title}</h2>
      <p id="tour-body" className="mt-2 text-pretty text-muted">{STEPS[step].body}</p>
      <div aria-hidden="true" className="mt-5 flex justify-center gap-1.5">
        {STEPS.map((item, index) => <span key={item.title} className={`size-2 rounded-full ${index === step ? 'bg-ink' : 'bg-line'}`} />)}
      </div>
      <div className="mt-6 flex items-center justify-between gap-3">
        <button type="button" onClick={onClose} className="inline-flex min-h-11 items-center rounded px-2 text-sm font-medium text-muted outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-accent">
          {isLast ? 'Close' : 'Skip tour'}
        </button>
        <div className="flex gap-2">
          {step > 0 && <Button variant="secondary" onClick={() => setStep(step - 1)}>Back</Button>}
          <Button onClick={() => (isLast ? onClose() : setStep(step + 1))}>{isLast ? 'Start swapping' : 'Next'}</Button>
        </div>
      </div>
    </dialog>
  )
}
