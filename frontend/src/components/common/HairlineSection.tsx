import type { ReactNode } from 'react'

interface HairlineSectionProps {
  id: string
  title: string
  // A short fact about the section (a count, a total), in mono at the heading's right end.
  meta?: ReactNode
  children: ReactNode
  className?: string
}

/**
 * A page section as the app draws them (Sessions, the profile): a heading row on a hairline, then its content. No
 * panel around it, so pages read as lists, like Messages and the Dashboard.
 */
export default function HairlineSection({ id, title, meta, children, className = '' }: HairlineSectionProps) {
  return (
    <section aria-labelledby={id} className={className}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-b border-line pb-3">
        <h2 id={id} className="text-base font-medium text-ink">{title}</h2>
        {/* On a narrow screen the note drops under the heading rather than squeezing both onto broken lines. */}
        {meta && <p className="figures text-[13px] whitespace-nowrap text-faint">{meta}</p>}
      </div>
      {children}
    </section>
  )
}
