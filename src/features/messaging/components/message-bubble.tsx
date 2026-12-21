import { TrashIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { PersonAvatar } from "@/components/dashboard/person-avatar";
import {
  type ChatMessage,
  type Conversation,
  type Side,
  useDeleteMessage,
} from "@/features/messaging/api/messaging";
import { RowMenu } from "@/features/clinical/components/row-menu";
import { chatTitle, messageMeta, messageSide, senderLine } from "@/features/messaging/lib/messages";
import { getErrorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";

/**
 * One message: theirs on the left in white, ours on the right on a tint, with who typed it when
 * that isn't plain, and the time (and "Read") under it. A deleted one keeps its place as "This
 * message was deleted". Your own can be deleted from its ⋯.
 */
export function MessageBubble({
  message,
  chat,
  side,
}: {
  message: ChatMessage;
  chat: Conversation;
  side: Side;
}) {
  const ours = messageSide(message, side) === "ours";
  const who = senderLine(message, chat, side);
  const avatarName = message.sender.name ?? chatTitle(chat, side);
  // Your own messages have no avatar ("You" is in the line under them), so nothing to indent past.
  const indent = message.mine ? "" : ours ? "pr-8" : "pl-8";
  const remove = useDeleteMessage(side, chat.id);
  const [confirming, setConfirming] = useState(false);

  return (
    <li className={cn("group flex flex-col gap-1", ours ? "items-end" : "items-start")}>
      {who && <span className={cn("type-caption-medium text-fg-caption", indent)}>{who}</span>}
      <div
        className={cn("flex max-w-[85%] items-end gap-2 sm:max-w-md", ours && "flex-row-reverse")}
      >
        {!message.mine && (
          <span className="shrink-0">
            <PersonAvatar name={avatarName} src={null} size="sm" />
          </span>
        )}
        {message.deleted ? (
          <p className="rounded-xl border border-dashed px-3 py-2 type-body-sm-regular text-fg-caption italic">
            This message was deleted
          </p>
        ) : (
          <p
            className={cn(
              "rounded-xl px-3 py-2 type-body-sm-regular break-words whitespace-pre-wrap text-fg-heading",
              ours ? "bg-brand-50" : "border bg-card",
            )}
          >
            {message.body}
          </p>
        )}
        {message.mine && !message.deleted && (
          <RowMenu
            label="Message actions"
            items={[{ label: "Delete", onSelect: () => setConfirming(true) }]}
          />
        )}
      </div>
      <span className={cn("type-caption text-fg-caption", indent)}>
        {messageMeta(message, side)}
      </span>
      {confirming && (
        <ConfirmDialog
          tone="danger"
          icon={<TrashIcon />}
          title="Delete this message?"
          confirmLabel="Delete"
          pending={remove.isPending}
          onClose={() => setConfirming(false)}
          onConfirm={() =>
            remove.mutate(message, {
              onSuccess: () => setConfirming(false),
              onError: (error) => toast.error(getErrorMessage(error)),
            })
          }
        >
          It’s removed for everyone in this chat. They’ll see that a message was deleted.
        </ConfirmDialog>
      )}
    </li>
  );
}
