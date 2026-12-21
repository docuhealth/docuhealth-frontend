import { PersonAvatar } from "@/components/dashboard/person-avatar";
import type { Conversation, Side } from "@/features/messaging/api/messaging";
import { chatSubtitle, chatTime, chatTitle, lastLine } from "@/features/messaging/lib/messages";
import { cn } from "@/lib/utils";

/** A chat in the list: avatar, who it's with, the last message, when, and how many are unread. */
export function ChatRow({
  chat,
  side,
  selected,
  onSelect,
}: {
  chat: Conversation;
  side: Side;
  selected: boolean;
  onSelect: () => void;
}) {
  const title = chatTitle(chat, side);
  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        aria-current={selected || undefined}
        className={cn(
          "flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left transition-colors",
          selected ? "bg-surface" : "hover:bg-surface",
        )}
      >
        <PersonAvatar name={title} src={null} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-center justify-between gap-2">
            <span className="truncate type-body-sm-medium text-fg-heading">{title}</span>
            {chat.lastMessageAt && (
              <span className="shrink-0 type-caption text-fg-caption">
                {chatTime(chat.lastMessageAt)}
              </span>
            )}
          </span>
          <span className="truncate type-caption text-fg-caption">{chatSubtitle(chat, side)}</span>
          <span className="flex items-center justify-between gap-2">
            <span
              className={cn(
                "truncate type-caption",
                chat.unread > 0 ? "type-caption-medium text-fg-heading" : "text-fg-body",
              )}
            >
              {lastLine(chat)}
            </span>
            {chat.unread > 0 && (
              <>
                <span
                  aria-hidden
                  className="grid h-4 min-w-4 shrink-0 place-content-center rounded-full bg-error-500 px-1 type-caption text-white"
                >
                  {chat.unread}
                </span>
                <span className="sr-only">{chat.unread} unread</span>
              </>
            )}
          </span>
        </span>
      </button>
    </li>
  );
}
