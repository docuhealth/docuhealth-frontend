import { useQuery } from "@tanstack/react-query";
import { conversationsQuery, type Side } from "@/features/messaging/api/messaging";
import { unreadCount } from "@/features/messaging/lib/messages";

/**
 * Unread messages across every chat, for the sidebar's Messages badge: refreshed on a push, when
 * the tab comes back, and every minute. 0 while unknown or unavailable.
 */
export function useUnreadMessages(side: Side) {
  const { data = [] } = useQuery({ ...conversationsQuery(side), refetchInterval: 60_000 });
  return unreadCount(data);
}
