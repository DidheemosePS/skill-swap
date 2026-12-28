import type { MemberRecord } from '../../types'
import { describeRecord } from '../../utils/records'

interface RecordLineProps {
  record: MemberRecord
  className?: string
}

/** The requester's record, shown wherever a request is answered (dashboard card, request dialog). */
export default function RecordLine({ record, className = '' }: RecordLineProps) {
  return <p className={`figures text-sm text-muted ${className}`}>{describeRecord(record)}</p>
}
