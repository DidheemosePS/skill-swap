import MessagesGuide from '../chat/MessagesGuide'
import Navbar from './Navbar'
import { DashboardSkeleton, ExploreSkeleton, ConversationRowsSkeleton, ProfileSkeleton, SessionsSkeleton, SettingsBodySkeleton } from './pageSkeletons'
import Skeleton from './Skeleton'
import { PageTitle } from './skeletons'

const MAIN = 'page-x py-6 sm:py-8'

// What a page looks like while it waits for data, drawn with the same pieces the page itself uses.
function Body({ pathname }: { pathname: string }) {
  if (pathname.startsWith('/explore')) return <main className={MAIN}><PageTitle>Explore</PageTitle><ExploreSkeleton /></main>
  if (pathname.startsWith('/sessions')) return <main className={MAIN}><PageTitle>Sessions</PageTitle><SessionsSkeleton /></main>
  if (pathname.startsWith('/settings')) return <main className={MAIN}><PageTitle>Settings</PageTitle><div className="mt-6"><SettingsBodySkeleton /></div></main>
  if (pathname.startsWith('/user/')) return <main className={MAIN}><ProfileSkeleton /></main>
  if (pathname.startsWith('/messages')) {
    // The same panel the page draws, so nothing jumps when the list arrives.
    return (
      <main className="page-x flex h-[calc(100dvh-73px-4rem)] flex-col lg:h-[calc(100dvh-73px)]">
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(20rem,24rem)_minmax(0,1fr)]">
            <div className="border-line lg:border-r"><ConversationRowsSkeleton /></div>
            <div className="hidden lg:block"><MessagesGuide /></div>
          </div>
        </div>
      </main>
    )
  }
  return <main className={MAIN}><DashboardSkeleton /></main>
}

/**
 * The reload screen: the real app frame (sidebar or top bar, with account and balance as placeholders) around
 * the same loading picture the page shows once it mounts, so a reload never flashes a different layout.
 */
export default function RouteSkeleton({ pathname }: { pathname: string }) {
  if (pathname.startsWith('/onboarding')) {
    return (
      <main role="status" aria-label="Loading" className="mx-auto max-w-2xl space-y-4 px-4 py-12">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-80 max-w-full" />
        <Skeleton className="mt-6 h-56 rounded-[14px]" />
      </main>
    )
  }
  return (
    <div role="status" aria-label="Loading">
      <Navbar placeholder counts={{ messages: 0 }} name="" avatarUrl={null} profileId="" />
      <Body pathname={pathname} />
    </div>
  )
}
