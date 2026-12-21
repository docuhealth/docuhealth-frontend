import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { type ReactNode, useCallback, useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import {
  type Conversation,
  conversationQuery,
  conversationsQuery,
  messagingKeys,
  type Side,
} from "@/features/messaging/api/messaging";
import { ChatList } from "@/features/messaging/components/chat-list";
import { ConversationPanel } from "@/features/messaging/components/conversation-panel";
import { chatTitle } from "@/features/messaging/lib/messages";
import { cn } from "@/lib/utils";

/** The list refreshes every minute or so; the open thread polls on its own. */

const WIDE = "(min-width: 1024px)";
/** Both panes show (the `lg` breakpoint): the chat on the right is in view without a tap. */
function useWide() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia?.(WIDE);
      query?.addEventListener("change", onChange);
      return () => query?.removeEventListener("change", onChange);
    },
    () => !!window.matchMedia?.(WIDE).matches,
  );
}
const LIST_POLL = 60_000;

/**
 * The chats on the left and the open one (`chatId`, or the newest) on the right; on phones one or
 * the other, with a way back. A chat opened from a push may not be in the list yet: it's read on
 * its own. A chat that's gone (its link ended) is left, with a note.
 */
export function Inbox({
  side,
  chatId,
  onChat,
  action,
  empty,
  cantReply,
  heading,
}: {
  side: Side;
  chatId: string | null;
  onChat: (chatId: string | null) => void;
  /** Beside "Chats": the patient's "New chat". */
  action?: ReactNode;
  /** What shows with no chats at all. */
  empty: ReactNode;
  /** In place of the composer when the staff member has left. */
  cantReply: (chat: Conversation) => ReactNode;
  heading: (chats: Conversation[] | undefined) => ReactNode;
}) {
  const queryClient = useQueryClient();
  const wide = useWide();
  const list = useQuery({
    ...conversationsQuery(side),
    refetchInterval: () => Math.round(LIST_POLL * (0.8 + Math.random() * 0.4)),
  });
  const chats = list.data;
  const listed = chats?.find((chat) => chat.id === chatId) ?? null;
  const single = useQuery({
    ...conversationQuery(side, chatId ?? ""),
    enabled: !!chatId && !!chats && !listed,
    retry: false,
  });
  const chosen = listed ?? (chatId ? (single.data ?? null) : null);
  // On wide screens a chat is always open: the chosen one, or the newest.
  const shown = chosen ?? (chatId ? null : (chats?.[0] ?? null));

  const leave = useCallback(() => {
    toast("This chat is no longer available.");
    onChat(null);
    void queryClient.invalidateQueries({ queryKey: messagingKeys.list(side) });
  }, [onChat, queryClient, side]);
  const singleGone = isAxiosError(single.error) && single.error.response?.status === 404;
  useEffect(() => {
    if (singleGone && chatId) leave();
  }, [singleGone, chatId, leave]);

  return (
    <>
      {heading(chats)}
      {!chats && !list.isError ? (
        <ListSkeleton />
      ) : !chats?.length && !chosen ? (
        empty
      ) : (
        <div
          className={cn(
            "flex min-h-120 overflow-hidden rounded-xl border bg-card",
            side === "patient"
              ? "h-[calc(100svh-7rem)] sm:h-[calc(100svh-8rem)]"
              : "h-[calc(100svh-15rem)]",
          )}
        >
          <section
            aria-label="Chats"
            className={cn(
              "w-full flex-col border-r lg:flex lg:w-80 lg:shrink-0 xl:w-96",
              chosen ? "hidden" : "flex",
            )}
          >
            <ChatList
              chats={chats ?? []}
              side={side}
              selectedId={shown?.id ?? null}
              onSelect={onChat}
              action={action}
            />
          </section>
          {shown && (
            <section
              aria-label={`Chat with ${chatTitle(shown, side)}`}
              className={cn("min-w-0 flex-1 flex-col lg:flex", chosen ? "flex" : "hidden")}
            >
              <ConversationPanel
                key={shown.id}
                chat={shown}
                side={side}
                markRead={!!chosen || wide}
                onBack={() => onChat(null)}
                onGone={leave}
                cantReply={cantReply(shown)}
              />
            </section>
          )}
        </div>
      )}
    </>
  );
}
