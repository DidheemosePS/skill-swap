import { useState } from 'react'
import type { DirectoryMember } from '../../types'
import MemberCard from './MemberCard'

interface MemberGridProps {
  members: DirectoryMember[]
  search: string
  onBook: (member: DirectoryMember) => void
  label?: string
}

// Twelve fills three rows of four, or four of three, before the page asks for more.
const PAGE_SIZE = 12

/**
 * The people grid: cells parted by hairlines, no boxes. Each cell draws its right and bottom line; the list runs
 * 20px past both page lines and the wrapper clips it, so the faces sit on the page's own edges and the outer
 * lines never show. A long result list arrives a page at a time; key it by the filters, so a new search restarts.
 */
export default function MemberGrid({ members, search, onBook, label }: MemberGridProps) {
  const [shown, setShown] = useState(PAGE_SIZE)
  const left = members.length - shown

  return (
    <>
      <div className="mt-3 overflow-hidden border-t border-line">
        <ul aria-label={label} className="-mx-5 grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {members.slice(0, shown).map((member) => <MemberCard key={member.user.id} member={member} search={search} onBook={onBook} />)}
        </ul>
      </div>
      {left > 0 && (
        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={() => setShown(shown + PAGE_SIZE)}
            className="inline-flex min-h-11 items-center rounded text-sm font-medium text-ink underline underline-offset-3 outline-none hover:text-accent-strong focus-visible:ring-2 focus-visible:ring-accent"
          >
            Show <span className="figures mx-1">{Math.min(left, PAGE_SIZE)}</span> more <span className="figures ml-1 text-muted no-underline">· {left} left</span>
          </button>
        </div>
      )}
    </>
  )
}
