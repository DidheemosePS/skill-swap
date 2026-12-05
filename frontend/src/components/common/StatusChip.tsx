export type StatusTone = 'you' | 'booked' | 'waiting' | 'review' | 'closed'

// The landing page's status chip: one word, tinted by what it asks of the member. No dot: the tint is the signal,
// and a dot is kept for one meaning only (the unread count, magenta, beside the time).
const TONES: Record<StatusTone, string> = {
  you: 'bg-blush text-accent-strong',
  booked: 'bg-mint text-[#17673f]',
  waiting: 'bg-lemon text-[#6b5300]',
  review: 'bg-sky text-[#1f4a7a]',
  closed: 'bg-ink/6 text-muted',
}

export default function StatusChip({ tone, label }: { tone: StatusTone; label: string }) {
  return (
    <span className={`inline-flex h-[22px] shrink-0 items-center rounded-full px-2 text-[12px] font-medium whitespace-nowrap ${TONES[tone]}`}>
      {label}
    </span>
  )
}
