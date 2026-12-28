import type { ReactNode } from 'react'

interface SettingsPanelProps {
  id: string
  title: string
  // One short line under the title; anything longer belongs in a tip or nowhere.
  hint?: ReactNode
  aside?: ReactNode
  children: ReactNode
}

/**
 * One settings group as a row of the settings page: what it is on the left (title, one hint, an optional link), the
 * controls on the right, a hairline under it. No card, so the page reads like the app's other lists.
 */
export default function SettingsPanel({ id, title, hint, aside, children }: SettingsPanelProps) {
  return (
    <section aria-labelledby={id} className="grid gap-x-10 gap-y-4 border-b border-line py-7 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <div>
        <h2 id={id} className="text-[15px] font-medium text-ink">{title}</h2>
        {hint && <p className="mt-1 text-[13px] text-pretty text-muted">{hint}</p>}
        {aside && <div className="mt-2">{aside}</div>}
      </div>
      <div className="min-w-0 max-w-[44rem]">{children}</div>
    </section>
  )
}
