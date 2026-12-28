import { useCallback, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useDismiss } from '../../hooks/useDismiss'
import type { ExploreFilters, ExploreSort } from '../../types'
import { SORT_OPTIONS, TYPE_OPTIONS } from '../../utils/exploreFilters'
import UnderlineTabs from './UnderlineTabs'
import { FLOATING_SURFACE } from './surfaces'

interface ExploreToolbarProps {
  filters: ExploreFilters
  onChange: (changes: Partial<ExploreFilters>) => void
  // Day, rating and reliable: the choices that narrow, counted on the button so a closed panel still says it's on.
  filterCount: number
  panel: ReactNode
  // Phones get the full-height drawer with its "Show N members" button instead of a popover.
  onOpenSheet: () => void
}

const tool = 'inline-flex h-11 shrink-0 items-center gap-1.5 rounded text-[14px] font-medium text-ink outline-none hover:text-accent-strong focus-visible:ring-2 focus-visible:ring-accent'

/**
 * The deal most members choose by, as the app's underlined tabs; Sort and Filters at the same line's end. Two
 * pieces on one hairline (each draws its own), so the Filters popover isn't clipped by the tabs' sideways scroll.
 */
export default function ExploreToolbar({ filters, onChange, filterCount, panel, onOpenSheet }: ExploreToolbarProps) {
  const [isOpen, setIsOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const sortId = useId()
  const phoneCount = filterCount + (filters.sort === 'recommended' ? 0 : 1)
  const close = useCallback(() => setIsOpen(false), [])
  useDismiss(ref, isOpen, close, triggerRef)

  function openFilters() {
    if (window.matchMedia('(min-width: 64rem)').matches) setIsOpen((current) => !current)
    else onOpenSheet()
  }

  return (
    <div className="flex items-end">
      <UnderlineTabs label="Deal" tabs={TYPE_OPTIONS} value={filters.type} onChange={(type) => onChange({ type })} className="min-w-0 flex-1" />
      <div className="flex shrink-0 items-center gap-5 border-b border-line pl-4 sm:pl-5">
        {/* A native select keeps the phone's own picker; it reads as plain text in the bar. */}
        {/* On phones only the word "Sort" hides (the select still names itself); the menu itself stays. */}
        {/* Desktop only: phones sort inside the "Sort & filter" drawer, so the tabs never scroll sideways. */}
        <label htmlFor={sortId} className="flex items-center gap-1 text-[14px] text-muted max-sm:hidden">
          <span>Sort</span>
          <select
            id={sortId}
            value={filters.sort}
            onChange={(event) => onChange({ sort: event.target.value as ExploreSort })}
            className="h-11 cursor-pointer rounded bg-transparent font-medium text-ink outline-none hover:text-accent-strong focus-visible:ring-2 focus-visible:ring-accent"
          >
            {SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <div ref={ref} className="relative">
          <button ref={triggerRef} type="button" aria-expanded={isOpen} onClick={openFilters} className={tool}>
            <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M3 6h14M6 10h8M8.5 14h3" />
            </svg>
            {/* Phones say what the drawer holds; below 360px the icon and count carry it, with the name kept for
                screen readers. */}
            <span className="sm:hidden max-[359px]:sr-only">Sort &amp; filter</span>
            <span className="max-sm:hidden">Filters</span>
            {/* The count of choices on. Phones keep sort in the same drawer, so a sort other than Recommended counts there. */}
            {filterCount > 0 && <span className="figures inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-xs text-white max-sm:hidden">{filterCount}</span>}
            {phoneCount > 0 && <span className="figures inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-xs text-white sm:hidden">{phoneCount}<span className="sr-only"> on</span></span>}
          </button>
          {isOpen && (
            <div role="dialog" aria-label="Filters" className={`absolute top-full right-0 z-30 mt-2 w-80 p-4 ${FLOATING_SURFACE}`}>
              {panel}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
