import { BellSlashIcon } from "@phosphor-icons/react";
import { EmptyState } from "@/components/empty-state";
import { Inbox } from "@/features/messaging/components/inbox";
import { unreadCount } from "@/features/messaging/lib/messages";
import { usePush } from "@/features/patient/lib/use-push";
import { plural } from "@/lib/format";

/**
 * A staff member's chats with patients: their own direct chats and their unit's shared inbox.
 * Staff can't start a chat; they read, reply and delete their own replies. In a unit inbox every
 * colleague sees every reply, with who sent it. With alerts off in this browser, new messages
 * still show as the page refreshes, and a hint says so.
 */
export function StaffMessagesPage({
  chatId,
  onChat,
}: {
  chatId: string | null;
  onChat: (chatId: string | null) => void;
}) {
  const { state: push } = usePush();
  const alertsOff = push === "ask" || push === "blocked";

  return (
    <Inbox
      side="staff"
      chatId={chatId}
      onChat={onChat}
      heading={(chats) => (
        <div className="flex flex-col gap-3 pb-4">
          <title>Messages · DocuHealth</title>
          <div className="flex flex-col gap-0.5">
            <h1 className="type-h4">Messages</h1>
            <p className="type-body-sm-regular text-fg-caption">
              {!chats
                ? "Patients’ messages to you and your unit."
                : unreadCount(chats) > 0
                  ? `${unreadCount(chats)} unread`
                  : chats.length
                    ? plural(chats.length, "chat")
                    : "Patients’ messages to you and your unit."}
            </p>
          </div>
          {alertsOff && (
            <p className="flex items-center gap-2 rounded-lg bg-warning-100 px-3 py-2 type-caption text-fg-heading">
              <BellSlashIcon aria-hidden className="size-4 shrink-0 text-warning-500" />
              Chat alerts are off in this browser. New messages show here as the page refreshes;
              turn alerts on in Settings.
            </p>
          )}
        </div>
      )}
      empty={
        <div className="rounded-xl border bg-card">
          <EmptyState
            title="No messages yet"
            description="When a patient messages you or your unit, the chat shows here."
          />
        </div>
      }
      cantReply={() => (
        <p className="type-body-sm-regular text-fg-body">
          This chat can be read but not answered any more.
        </p>
      )}
    />
  );
}
