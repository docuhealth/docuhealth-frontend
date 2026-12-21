import { ChatCircleDotsIcon, PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Inbox } from "@/features/messaging/components/inbox";
import { NewMessageDialog } from "@/features/messaging/components/new-message-dialog";
import { unreadCount } from "@/features/messaging/lib/messages";
import { PageHeading } from "@/features/patient/components/page-heading";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { plural } from "@/lib/format";

/**
 * The patient's chats with their care providers (or, acting for someone, that person's): the
 * chats on the left, the open one (`chatId`, or the newest) on the right. "New chat" opens the
 * picker; a chat whose staff member left offers a new chat at the same facility.
 */
export function MessagesPage({
  chatId,
  onChat,
}: {
  chatId: string | null;
  onChat: (chatId: string | null) => void;
}) {
  // The picker, open at a facility (or none).
  const [picker, setPicker] = useState<{ facility: string | null } | null>(null);

  return (
    <>
      <Inbox
        side="patient"
        chatId={chatId}
        onChat={onChat}
        heading={(chats) => (
          <PageHeading
            title="Messages"
            subtitle={
              !chats
                ? null
                : chats.length === 0
                  ? "No messages yet"
                  : unreadCount(chats) > 0
                    ? `${unreadCount(chats)} unread`
                    : plural(chats.length, "chat")
            }
          />
        )}
        action={
          <Button className="h-10 px-4" onClick={() => setPicker({ facility: null })}>
            <PlusIcon />
            New chat
          </Button>
        }
        empty={
          <div className="flex flex-col items-center pb-16">
            <PatientEmpty
              icon={<ChatCircleDotsIcon />}
              title="No messages yet"
              description="Message the doctors, nurses and teams at places you’ve visited."
            />
            <Button className="-mt-10 h-10 px-5" onClick={() => setPicker({ facility: null })}>
              <PlusIcon />
              Start a chat
            </Button>
          </div>
        }
        cantReply={(chat) => (
          <>
            <p className="min-w-0 flex-1 type-body-sm-regular text-fg-body">
              You can’t reply here: this staff member has left. Start a chat with someone else.
            </p>
            <Button
              variant="outline"
              className="h-10 px-4"
              onClick={() => setPicker({ facility: chat.group?.id ?? null })}
            >
              New chat
            </Button>
          </>
        )}
      />
      <NewMessageDialog
        open={!!picker}
        onOpenChange={(open) => !open && setPicker(null)}
        facilityId={picker?.facility}
        onStarted={onChat}
      />
    </>
  );
}
