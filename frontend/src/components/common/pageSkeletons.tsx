import { getButtonClasses } from './buttonStyles'
import Skeleton from './Skeleton'
import {
  RowsSkeleton,
} from './skeletons'

// What each page shows under its title while its first data loads. The pages render these themselves, and the
// reload screen (AuthGate) renders the same ones, so a reload and an in-app visit wait on one identical picture.

// Underlined tab labels in their real words, the first one chosen, as UnderlineTabs draws them.
const TabLabels = ({ labels }: { labels: string[] }) => (
  <div aria-hidden="true" className="flex gap-5 border-b border-line">
    {labels.map((label, index) => <span key={label} className={`relative inline-flex h-11 items-center text-[14px] font-medium ${index === 0 ? 'text-ink after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-ink' : 'text-muted'}`}>{label}</span>)}
  </div>
)

/** The Dashboard's shape: the greeting, the seven-day strip (today in black), the two lists, the record band. */
export function DashboardSkeleton() {
  return (
    <>
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-3"><Skeleton className="h-10 w-80 max-w-full" /><Skeleton className="h-4 w-56 max-w-full" /></div>
        <span aria-hidden="true" className={getButtonClasses('secondary', 'max-sm:hidden')}>Find a swap</span>
      </div>
      <div className="mt-6 grid grid-cols-[repeat(7,minmax(11rem,1fr))] divide-x divide-line overflow-hidden rounded-[14px] border border-line bg-card lg:grid-cols-7">
        {[0, 1, 2, 3, 4, 5, 6].map((key) => (
          <div key={key} className={`min-h-40 space-y-3 p-3.5 ${key === 0 ? 'bg-next' : ''}`}><Skeleton className="h-5 w-14" />{key === 0 && <Skeleton className="h-14 w-full" />}</div>
        ))}
      </div>
      <div className="mt-10 grid items-start gap-10 lg:grid-cols-2 lg:gap-12">
        <div><TabLabels labels={['Your turn', 'Settling', 'Their turn']} /><RowsSkeleton count={3} /></div>
        <div><TabLabels labels={['Two-way', 'One-way']} /><RowsSkeleton count={2} /></div>
      </div>
    </>
  )
}

/** Explore below its search and toggles: the count line, then the first section of people. */
export function ExploreResultsSkeleton() {
  // A section heading, then one row of the people grid: face, name, line, tag, rating and button per cell.
  return (
    <div>
      <div className="mt-7"><Skeleton className="h-4 w-56" /></div>
      <div className="mt-3 overflow-hidden border-t border-line">
        <div className="-mx-5 grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[0, 1, 2, 3].map((key) => (
            <div key={key} className="space-y-3 border-r border-b border-line px-5 py-6">
              <Skeleton className="size-14 rounded-full" /><Skeleton className="h-4 w-32" /><Skeleton className="h-3.5 w-48 max-w-full" /><Skeleton className="h-6 w-40" /><Skeleton className="h-9 w-32" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function ExploreSkeleton() {
  return (
    <>
      <div aria-hidden="true" className="flex h-13 items-center gap-3 rounded-[10px] bg-ink/[0.045] px-4 text-base text-muted">
        <svg viewBox="0 0 20 20" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="9" cy="9" r="6" /><path d="m14 14 4 4" /></svg>
        <span className="truncate">Search a skill, like Python</span>
      </div>
      <div aria-hidden="true" className="mt-3 flex items-end lg:mt-4">
        <div className="min-w-0 flex-1"><TabLabels labels={['All', 'Two-way', 'One-way']} /></div>
        <span className="inline-flex h-11 items-center border-b border-line pl-5 text-[14px] font-medium">Filters</span>
      </div>
      <ExploreResultsSkeleton />
    </>
  )
}

export const ConversationRowsSkeleton = () => <div className="px-3"><RowsSkeleton count={5} action={false} /></div>

export function SessionsSkeleton() {
  // The page's two columns: the agenda by day, and the side column of what just ended and the history.
  const head = (title: string) => <p aria-hidden="true" className="border-b border-line pb-3 text-base font-medium text-ink">{title}</p>
  return (
    <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-14">
      <div>{head('Coming up')}<RowsSkeleton count={4} avatar="sm" /></div>
      <div className="flex flex-col gap-10">
        <div>{head('Just ended')}<RowsSkeleton count={2} avatar="xs" action={false} /></div>
        <div>{head('Past')}<RowsSkeleton count={3} avatar="xs" action={false} /></div>
      </div>
    </div>
  )
}

export const SettingsBodySkeleton = () => (
  // The settings page's shape: the index on the left, then rows of label beside fields.
  <div className="grid items-start gap-10 lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-14">
    <div aria-hidden="true" className="hidden flex-col lg:flex">
      {['Profile', 'Skills', 'Availability', 'Account'].map((label, index) => <span key={label} className={`flex min-h-10 items-center border-l-2 pl-3.5 text-[14px] font-medium ${index === 0 ? 'border-ink text-ink' : 'border-line text-muted'}`}>{label}</span>)}
    </div>
    <div>
      {[0, 1].map((key) => (
        <div key={key} className="grid gap-x-10 gap-y-4 border-b border-line py-7 lg:grid-cols-[14rem_minmax(0,1fr)]">
          <div className="space-y-2"><Skeleton className="h-4 w-28" /><Skeleton className="h-3.5 w-40" /></div>
          <div className="max-w-2xl space-y-5"><Skeleton className="size-20 rounded-full" /><div className="h-11 rounded-lg bg-surface" /><div className="h-11 rounded-lg bg-surface" /></div>
        </div>
      ))}
    </div>
  </div>
)

export function ProfileSkeleton() {
  // The side column (face, name, the black deal tile) beside the hairline sections.
  return (
    <div className="grid gap-10 lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-16">
      <div className="space-y-3">
        <Skeleton className="size-20 rounded-full" /><Skeleton className="h-9 w-56" /><Skeleton className="h-4 w-64 max-w-full" /><Skeleton className="h-3.5 w-48" />
        <div aria-hidden="true" className="mt-6 h-52 animate-pulse rounded-[14px] bg-next motion-reduce:animate-none" />
      </div>
      <div className="space-y-10">
        {['About', 'When you can meet', 'Reviews'].map((title) => (
          <div key={title}>
            <p aria-hidden="true" className="border-b border-line pb-3 text-base font-medium text-ink">{title}</p>
            <div className="space-y-2.5 pt-4"><Skeleton className="h-3.5" /><Skeleton className="h-3.5 w-5/6" /><Skeleton className="h-3.5 w-2/3" /></div>
          </div>
        ))}
      </div>
    </div>
  )
}
