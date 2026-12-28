import { Link } from 'react-router-dom'
import type { AsyncStatus } from '../../hooks/useAsyncData'
import type { MemberRecord } from '../../types'
import AlertBanner from '../common/AlertBanner'
import Skeleton from '../common/Skeleton'

interface RecordBandProps {
  record: MemberRecord | null
  status: AsyncStatus
  onRetry: () => void
  profileId: string
}

/**
 * The member's own record as one mint band at the foot of the page: the same figures others see on their
 * requests, as large numbers parted by hairlines, and the profile one tap away. Phones keep the three figures
 * side by side in equal columns, a little smaller, rather than wrapping the last onto its own line.
 */
export default function RecordBand({ record, status, onRetry, profileId }: RecordBandProps) {
  const isNew = record !== null && record.sessionsTaught + record.sessionsLearned === 0
  const figures = record && [
    { value: String(record.sessionsTaught), label: record.sessionsTaught === 1 ? 'session taught' : 'sessions taught' },
    { value: String(record.sessionsLearned), label: 'learned' },
    ...(record.attendanceRate !== null ? [{ value: `${Math.round(record.attendanceRate * 100)}%`, label: 'turned up' }] : []),
  ]

  return (
    <section aria-labelledby="your-record-heading" className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-4 rounded-[14px] bg-mint px-6 py-5 sm:px-7">
      <h2 id="your-record-heading" className="sr-only">Your record</h2>
      {status === 'loading' && !record && <div role="status" aria-label="Loading your record" className="flex gap-8"><Skeleton className="h-12 w-24" /><Skeleton className="h-12 w-24" /></div>}
      {status === 'error' && <div className="flex-1"><AlertBanner tone="inset" message="We couldn't load your record." onRetry={onRetry} /></div>}
      {status !== 'error' && isNew && <p className="max-w-xl text-[15px] text-ink">No sessions yet. Each one you finish shows here and on your requests, so people know you turn up.</p>}
      {status !== 'error' && figures && !isNew && (
        <dl className="grid w-full grid-cols-3 divide-x divide-[#17673f]/20 sm:flex sm:w-auto">
          {figures.map((figure) => (
            <div key={figure.label} className="flex flex-col-reverse justify-end px-3 first:pl-0 sm:px-6">
              <dt className="mt-1 text-[13px] text-pretty text-[#17673f] sm:text-[14px]">{figure.label}</dt>
              <dd className="figures text-[32px] leading-none tracking-[-0.03em] text-ink sm:text-[40px]">{figure.value}</dd>
            </div>
          ))}
        </dl>
      )}
      <Link to={`/user/${profileId}`} className="inline-flex min-h-11 items-center rounded text-sm font-medium text-ink underline underline-offset-3 outline-none hover:text-accent-strong focus-visible:ring-2 focus-visible:ring-accent sm:ml-auto lg:min-h-9">
        This is what people see on your requests
      </Link>
    </section>
  )
}
