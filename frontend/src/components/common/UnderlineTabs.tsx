import type { ReactNode } from 'react'

export interface UnderlineTab<T extends string> {
  value: T
  label: string
  // Shown beside the label when above 0; leave it out for a view that needs no count (All).
  count?: number
}

interface UnderlineTabsProps<T extends string> {
  label: string
  tabs: UnderlineTab<T>[]
  value: T
  onChange: (value: T) => void
  // A link that sits at the row's right end (Explore), on the same hairline.
  trailing?: ReactNode
  className?: string
}

/**
 * Views over a list as underlined tabs, the same mark the nav uses for the current page: a 2px bar under the
 * chosen one and a line that draws in on hover. Used by Messages and the Dashboard, so the two read as one app.
 */
export default function UnderlineTabs<T extends string>({ label, tabs, value, onChange, trailing, className = '' }: UnderlineTabsProps<T>) {
  return (
    <div className={`flex items-center gap-5 overflow-x-auto border-b border-line ${className}`}>
      <div role="group" aria-label={label} className="flex gap-5">
        {tabs.map((tab) => {
          const isOn = tab.value === value
          return (
            <button
              key={tab.value}
              type="button"
              aria-pressed={isOn}
              onClick={() => onChange(tab.value)}
              className={`relative inline-flex h-11 shrink-0 items-center gap-1.5 text-[14px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset ${isOn ? 'text-ink after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-ink' : 'text-muted hover:text-ink'} before:pointer-events-none before:absolute before:inset-x-0 before:bottom-0 before:h-0.5 before:origin-right before:scale-x-0 before:rounded-full before:bg-current before:transition-transform before:duration-180 before:ease-kit hover:before:origin-left hover:before:scale-x-100`}
            >
              {tab.label}
              {tab.count !== undefined && tab.count > 0 && <span className="figures text-[13px] text-faint">{tab.count}</span>}
            </button>
          )
        })}
      </div>
      {trailing && <div className="ml-auto shrink-0">{trailing}</div>}
    </div>
  )
}
