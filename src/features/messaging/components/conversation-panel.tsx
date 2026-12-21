import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import {
  type Conversation,
  messagingKeys,
  type Side,
  threadQuery,
  useMarkRead,
  useSendMessage,
} from "@/features/messaging/api/messaging";
import { ConversationHeader } from "@/features/messaging/components/conversation-header";
import { ConversationThread } from "@/features/messaging/components/conversation-thread";
import { MessageComposer } from "@/features/messaging/components/message-composer";
import type { PendingMessage } from "@/features/messaging/components/pending-bubble";
import { getErrorMessage } from "@/lib/api";

/** 20–30 s while a thread is open, a little random so clients don't all ask at once. */
const OPEN_THREAD_POLL = 25_000;
const jitter = (ms: number) => Math.round(ms * (0.8 + Math.random() * 0.4));

const status = (error: unknown) => (isAxiosError(error) ? error.response?.status : undefined);

/** The page is in front: reading marks and polling wait while the tab is hidden. */
function useVisible() {
  return useSyncExternalStore(
    (onChange) => {
      document.addEventListener("visibilitychange", onChange);
      window.addEventListener("focus", onChange);
      return () => {
        document.removeEventListener("visibilitychange", onChange);
        window.removeEventListener("focus", onChange);
      };
    },
    () => document.visibilityState === "visible",
  );
}

const newClientId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

/**
 * The open chat: who it's with, the messages and the composer. It fetches what's new every 20–30 s
 * while shown (and when the tab comes back); a send shows at once and is retried with the same
 * `client_id`, in order. Once `markRead` (it's in view: tapped, or beside the list on a wide
 * screen), what's on screen is marked read. A chat that's gone (404: the link ended) calls `onGone`; one
 * whose staff member left shows `cantReply` instead of the composer.
 */
export function ConversationPanel({
  chat,
  side,
  markRead,
  onBack,
  onGone,
  cantReply,
}: {
  chat: Conversation;
  side: Side;
  markRead: boolean;
  onBack: () => void;
  onGone: () => void;
  cantReply: ReactNode;
}) {
  const queryClient = useQueryClient();
  const visible = useVisible();
  const thread = useQuery({
    ...threadQuery(side, chat.id),
    refetchInterval: (query) =>
      query.state.status === "error"
        ? Math.min(120_000, OPEN_THREAD_POLL * 2 ** query.state.fetchFailureCount)
        : jitter(OPEN_THREAD_POLL),
  });
  const messages = thread.data;

  // The link ended (a grant withdrawn, a dependant upgraded): leave the chat.
  const gone = status(thread.error) === 404;
  useEffect(() => {
    if (gone) onGone();
  }, [gone, onGone]);

  // Read marks: up to the newest message on screen, once it's from someone else.
  const { mutate: read } = useMarkRead(side);
  const marked = useRef(0);
  const newest = messages?.at(-1);
  const newestSeq = newest?.seq ?? 0;
  const newestTheirs = !!newest && !newest.mine;
  useEffect(() => {
    if (!markRead || !visible || !newestTheirs || newestSeq <= marked.current) return;
    const timer = setTimeout(() => {
      marked.current = newestSeq;
      read({ conversationId: chat.id, seq: newestSeq });
    }, 1500);
    return () => clearTimeout(timer);
  }, [markRead, visible, newestTheirs, newestSeq, chat.id, read]);

  // Sending: shown at once, sent in order, each retry with the same client_id.
  const send = useSendMessage(side, chat.id);
  const [pending, setPending] = useState<PendingMessage[]>([]);
  const bodies = useRef(new Map<string, string>());
  const queue = useRef<Promise<void>>(Promise.resolve());
  const [pausedUntil, setPausedUntil] = useState<number | null>(null);
  useEffect(() => {
    if (!pausedUntil) return;
    const timer = setTimeout(() => setPausedUntil(null), Math.max(0, pausedUntil - Date.now()));
    return () => clearTimeout(timer);
  }, [pausedUntil]);

  const setStatus = (clientId: string, next: PendingMessage["status"]) =>
    setPending((all) =>
      all.map((each) => (each.clientId === clientId ? { ...each, status: next } : each)),
    );
  const drop = (clientId: string) => {
    bodies.current.delete(clientId);
    setPending((all) => all.filter((each) => each.clientId !== clientId));
  };

  function deliver(clientId: string) {
    queue.current = queue.current.then(async () => {
      const body = bodies.current.get(clientId);
      if (body === undefined) return;
      setStatus(clientId, "sending");
      try {
        await send.mutateAsync({ clientId, body });
        drop(clientId);
      } catch (error) {
        setStatus(clientId, "failed");
        if (status(error) === 429) setPausedUntil(Date.now() + 30_000);
        if (status(error) === 403) {
          void queryClient.invalidateQueries({ queryKey: messagingKeys.list(side) });
          void queryClient.invalidateQueries({
            queryKey: messagingKeys.conversation(side, chat.id),
          });
        }
        if (status(error) !== 429) toast.error(getErrorMessage(error));
      }
    });
  }

  function compose(body: string) {
    const clientId = newClientId();
    bodies.current.set(clientId, body);
    setPending((all) => [...all, { clientId, body, status: "sending" }]);
    deliver(clientId);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ConversationHeader chat={chat} side={side} onBack={onBack} />
      <ConversationThread
        chat={chat}
        side={side}
        messages={messages ?? (thread.isError ? [] : undefined)}
        pending={pending}
        onRetry={deliver}
        onRemove={drop}
      />
      {chat.canReply ? (
        <MessageComposer
          onSend={compose}
          paused={pausedUntil ? "Too many messages at once. Wait a moment, then send again." : null}
        />
      ) : (
        <div className="flex flex-wrap items-center gap-3 border-t bg-card px-4 py-3">
          {cantReply}
        </div>
      )}
    </div>
  );
}
