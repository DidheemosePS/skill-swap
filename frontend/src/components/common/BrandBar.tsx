import BrandMark from './BrandMark'

/**
 * The top bar for pages outside the app (sign in, not found): the app bar's 72px height, hairline and page lines,
 * holding only the wordmark. A plain link, since "/" is the separate landing page, not a React route.
 */
export default function BrandBar() {
  return (
    <header className="border-b border-line">
      <div className="page-x flex h-[72px] items-center">
        <a href="/" aria-label="Skill Swap home" className="inline-flex min-h-11 items-center rounded outline-none focus-visible:ring-2 focus-visible:ring-accent">
          <BrandMark />
        </a>
      </div>
    </header>
  )
}
