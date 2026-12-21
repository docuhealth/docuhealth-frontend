import { useEffect, useRef } from "react";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import type { ChatMessage, Conversation, Side } from "@/features/messaging/api/messaging";
import { MessageBubble } from "@/features/messaging/components/message-bubble";
import { type PendingMessage, PendingBubble } from "@/features/messaging/components/pending-bubble";
import { byDay, chatTitle } from "@/features/messaging/lib/messages";

/** A chat's messages by day ("Today" on a chip), then any still sending, scrolled to the newest. */
export function ConversationThread({
  chat,
  side,
  messages,
  pending,
  onRetry,
  onRemove,
}: {
  chat: Conversation;
  side: Side;
  /** `undefined` while loading. */
  messages: ChatMessage[] | undefined;
  pending: PendingMessage[];
  onRetry: (clientId: string) => void;
  onRemove: (clientId: string) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const newest = messages?.at(-1)?.seq ?? 0;
  useEffect(() => {
    const element = scroller.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [chat.id, newest, pending.length]);

  const empty = messages?.length === 0 && pending.length === 0;
  return (
    <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto bg-background p-4 sm:p-6">
      {!messages ? (
        <ListSkeleton />
      ) : empty ? (
        <p className="py-10 text-center type-body-sm-regular text-fg-caption">
          {side === "patient"
            ? `No messages yet. Say hello to ${chatTitle(chat, side)}.`
            : "No messages yet."}
        </p>
      ) : (
        <div className="flex flex-col gap-6">
          {byDay(messages).map((day) => (
            <section key={day.label} aria-label={day.label} className="flex flex-col gap-4">
              <span className="self-center rounded-full bg-line px-3 py-0.5 type-caption-medium text-fg-body">
                {day.label}
              </span>
              <ol className="flex flex-col gap-4">
                {day.items.map((message) => (
                  <MessageBubble key={message.seq} message={message} chat={chat} side={side} />
                ))}
              </ol>
            </section>
          ))}
          {pending.length > 0 && (
            <ol aria-label="Sending" className="flex flex-col gap-4">
              {pending.map((message) => (
                <PendingBubble
                  key={message.clientId}
                  message={message}
                  onRetry={() => onRetry(message.clientId)}
                  onRemove={() => onRemove(message.clientId)}
                />
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
