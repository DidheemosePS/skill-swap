import { Link, NavLink } from 'react-router-dom'
import AvatarMenu from './AvatarMenu'
import BottomTabs from './BottomTabs'
import { countWords, NAV_LINKS } from './navLinks'
import type { NavCountKey } from './navLinks'
import NavCount from './NavCount'
import Skeleton from './Skeleton'
import BrandMark from './BrandMark'

interface NavbarProps {
  counts: Record<NavCountKey, number>
  name: string
  avatarUrl: string | null
  profileId: string
  // The reload screen draws the real frame before the member has loaded: the account shows as a placeholder.
  placeholder?: boolean
}

const pillClasses =
  'relative inline-flex h-9 items-center gap-1.5 rounded-[8px] px-3 text-[15px] font-medium text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent ' +
  // The landing page's nav word: no pill or fill, a 2px line draws in under it on hover and focus (from the left,
  // leaving to the right); the current page keeps a still 2px bar, so it never rests on colour alone.
  'before:pointer-events-none before:absolute before:inset-x-3 before:-bottom-0.5 before:h-0.5 before:origin-right before:scale-x-0 before:rounded-full before:bg-current before:transition-transform before:duration-180 before:ease-kit hover:before:origin-left hover:before:scale-x-100 focus-visible:before:origin-left focus-visible:before:scale-x-100'

const currentBar = 'after:absolute after:inset-x-3 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-current'

/**
 * The landing page's bar at every width: opaque ground, one hairline under it, the wordmark on the left line,
 * the places in the middle and the account on the right line; phones move the places to bottom tabs.
 */
export default function Navbar({ counts, name, avatarUrl, profileId, placeholder = false }: NavbarProps) {
  return (
    <>
      <header className="sticky top-0 z-20 border-b border-line bg-shell">
        {/* Lets keyboard users jump past the nav; it only appears while focused. */}
        <a
          href="#main"
          className="sr-only rounded-lg bg-accent text-sm font-semibold text-white outline-none focus:not-sr-only focus:absolute focus:top-3 focus:left-4 focus:z-30 focus:px-4 focus:py-2.5 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          Skip to content
        </a>
        <div className="page-x flex h-[72px] items-center gap-2">
          <Link to="/dashboard" className="mr-auto inline-flex min-h-11 items-center rounded whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-accent md:mr-0 md:flex-1">
            <BrandMark />
          </Link>
          <nav aria-label="Main" className="hidden gap-1 md:flex">
            {NAV_LINKS.map((link) => {
              const count = link.countKey ? counts[link.countKey] : 0
              return (
                <NavLink
                  key={link.to}
                  to={link.to}
                  className={({ isActive }) => `${pillClasses} ${isActive ? currentBar : ''}`}
                >
                  {/* The visible label leads the spoken name; the badge is aria-hidden, so its meaning is said here. */}
                  {link.label}{' '}
                  <NavCount value={count} tone="board" />
                  {count > 0 && <span className="sr-only">{countWords(link.countKey, count)}</span>}
                </NavLink>
              )
            })}
          </nav>
          <div className="flex items-center justify-end gap-1 sm:gap-2 md:flex-1">
            {placeholder ? (
              <Skeleton className="m-1 size-9 rounded-full" />
            ) : (
              <AvatarMenu name={name} avatarUrl={avatarUrl} profileId={profileId} />
            )}
          </div>
        </div>
      </header>
      <BottomTabs counts={counts} />
    </>
  )
}
