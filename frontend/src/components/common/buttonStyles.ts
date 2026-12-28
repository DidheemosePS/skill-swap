export type ButtonVariant = 'primary' | 'secondary' | 'onNext'

const VARIANTS: Record<ButtonVariant, string> = {
  // Magenta: the primary is the member's next step, the one filled button a view leads with.
  // Disabled drops to a soft fill with muted text, so it reads as unavailable rather than as a faded primary.
  primary: 'bg-accent text-white hover:bg-accent-strong disabled:bg-canvas disabled:text-muted',
  // The kit's tonal secondary (the landing page's): a soft ink tint that deepens on hover, no border.
  secondary: 'bg-ink/8 text-ink hover:bg-ink/14 disabled:bg-ink/5 disabled:text-muted',
  // The action on the black tile: magenta, with a white ring that shows on the black behind it.
  onNext: 'bg-accent text-white hover:bg-accent-strong focus-visible:ring-white focus-visible:ring-offset-next',
}

/** Shared with links styled as buttons, such as Join meeting. */
export const getButtonClasses = (variant: ButtonVariant = 'primary', className = '') =>
  `inline-flex min-h-11 items-center justify-center gap-2 rounded-[8px] px-6 text-[15px] font-medium whitespace-nowrap transition duration-180 ease-kit outline-none hover:-translate-y-px focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 active:translate-y-px active:scale-[0.985] disabled:cursor-not-allowed disabled:translate-y-0 disabled:scale-100 motion-reduce:transform-none motion-reduce:transition-none ${VARIANTS[variant]} ${className}`
