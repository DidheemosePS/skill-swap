import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Avatar from '../common/Avatar'

interface TurnRowProps {
  name: string
  peerId: string
  avatarUrl: string | null
  // What the row is about, in bold (the person, or "Python with Dina"); it links to their profile.
  title: ReactNode
  line: string
  // An extra line under the sentence: the requester's record on a request.
  detail?: ReactNode
  action: ReactNode
}

/**
 * One row of the Dashboard's lists, drawn like a Messages row: face, who, one plain sentence, and the one action
 * on the right. Rows are parted by hairlines, never boxed. On a phone the action drops under the text.
 */
export default function TurnRow({ name, peerId, avatarUrl, title, line, detail, action }: TurnRowProps) {
  return (
    <li className="grid grid-cols-[2.25rem_minmax(0,1fr)] items-center gap-x-3.5 gap-y-2.5 border-b border-line py-4 sm:grid-cols-[2.25rem_minmax(0,1fr)_auto]">
      <span className="self-start"><Avatar name={name} url={avatarUrl} size="sm" /></span>
      <div className="min-w-0">
        <p className="text-[15px] font-semibold text-ink">
          <Link to={`/user/${peerId}`} className="rounded outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent">{title}</Link>
        </p>
        <p className="text-[14px] text-pretty text-muted">{line}</p>
        {detail}
      </div>
      <div className="col-start-2 sm:col-start-3">{action}</div>
    </li>
  )
}
