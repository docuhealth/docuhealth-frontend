import { CaretLeftIcon } from "@phosphor-icons/react";
import { PersonAvatar } from "@/components/dashboard/person-avatar";
import { Button } from "@/components/ui/button";
import type { Conversation, Side } from "@/features/messaging/api/messaging";
import { chatSubtitle, chatTitle } from "@/features/messaging/lib/messages";

/** Who the chat is with and where; on phones a way back to the chats. */
export function ConversationHeader({
  chat,
  side,
  onBack,
}: {
  chat: Conversation;
  side: Side;
  onBack: () => void;
}) {
  const title = chatTitle(chat, side);
  return (
    <header className="flex items-center gap-3 border-b px-4 py-3 sm:px-5">
      <Button variant="ghost" size="icon" onClick={onBack} className="-ml-2 lg:hidden">
        <CaretLeftIcon className="size-5" />
        <span className="sr-only">Back to chats</span>
      </Button>
      <PersonAvatar name={title} src={null} />
      <div className="flex min-w-0 flex-1 flex-col">
        <h2 className="truncate type-body-sm-medium text-fg-heading">{title}</h2>
        <p className="truncate type-caption text-fg-caption">{chatSubtitle(chat, side)}</p>
      </div>
    </header>
  );
}
