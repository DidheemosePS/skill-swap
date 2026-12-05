import { useAsyncData } from '../../hooks/useAsyncData'
import { useCurrentUser } from '../../hooks/useAuth'
import { useChatEvents } from '../../hooks/useWebSocket'
import { fetchUnreadCount } from '../../services/chatService'
import Navbar from './Navbar'

export default function AppNavbar() {
  const user = useCurrentUser()
  const unread = useAsyncData(fetchUnreadCount)
  // Keeps the unread count current as messages arrive on any page.
  useChatEvents(unread.retry)

  return (
    <Navbar
      counts={{ messages: unread.data ?? 0 }}
      name={user.name}
      avatarUrl={user.avatarUrl}
      profileId={user.id}
    />
  )
}
