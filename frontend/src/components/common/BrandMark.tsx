/**
 * The wordmark: "skill/swap", the slash in magenta as the swap between two people. onDark sets it in white
 * for dark bands such as the landing hero. The accessible name stays "Skill Swap".
 */
export default function BrandMark({ onDark = false }: { onDark?: boolean }) {
  return (
    <span className={`font-display text-[22px] leading-none font-medium tracking-[-0.02em] ${onDark ? 'text-white' : 'text-ink'}`}>
      <span aria-hidden="true">skill<span className="text-accent">/</span>swap</span>
      <span className="sr-only">Skill Swap</span>
    </span>
  )
}
