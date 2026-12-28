import Skeleton from './Skeleton'

// Loading pieces drawn in the shape of what replaces them (same card, padding, avatar and button sizes), so
// nothing jumps when the real content lands. Shared by each page's own loading state and by the reload screen.

const AVATAR = { xs: 'size-7', sm: 'size-9', lg: 'size-14', xl: 'size-20' }
const Circle = ({ size }: { size: keyof typeof AVATAR }) => <Skeleton className={`${AVATAR[size]} shrink-0 rounded-full`} />
/** A button-sized pill in the white of a secondary button. */
export const ButtonBone = ({ className = 'w-28' }: { className?: string }) => <div aria-hidden="true" className={`h-11 shrink-0 rounded-[8px] bg-surface lg:h-9 ${className}`} />

/** A page title in its real words, so the heading never swaps from a bar to text. */
export const PageTitle = ({ children }: { children: string }) => <p aria-hidden="true" className="font-display text-4xl font-normal tracking-[-0.04em] text-ink sm:text-5xl">{children}</p>

/** One row of a list: face, name, a line, and optionally its action. Inbox, conversations, history, ledger. */
export function RowSkeleton({ avatar = 'sm', action = true, divided = true }: { avatar?: 'xs' | 'sm'; action?: boolean; divided?: boolean }) {
  return (
    <div className={`flex items-center gap-3 py-3.5 ${divided ? 'border-t border-line/70 first:border-t-0' : ''}`}>
      <Circle size={avatar} />
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton className="h-4 w-32 max-w-full" />
        <Skeleton className="h-3.5 w-56 max-w-full" />
      </div>
      {action && <ButtonBone />}
    </div>
  )
}

export function RowsSkeleton({ count = 3, ...row }: { count?: number; avatar?: 'xs' | 'sm'; action?: boolean }) {
  return <>{Array.from({ length: count }, (_, index) => <RowSkeleton key={index} {...row} />)}</>
}
