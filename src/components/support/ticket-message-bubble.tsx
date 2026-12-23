import { PaperclipIcon } from "@phosphor-icons/react";
import { PersonAvatar } from "@/components/dashboard/person-avatar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { TicketMessage } from "@/lib/facility-tickets";
import { formatExactFileSize, formatTime, initials } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * One message on a ticket: `ours` on the right in the brand color, the other side's on the left,
 * under `other` (their hospital, or DocuHealth Support).
 */
export function TicketMessageBubble({
  message,
  ours,
  other,
}: {
  message: TicketMessage;
  ours: boolean;
  other: string;
}) {
  const who = ours ? (message.mine ? "You" : null) : other;

  return (
    <li className={cn("flex items-start gap-2 sm:gap-3", ours && "flex-row-reverse")}>
      {ours ? (
        <PersonAvatar name={message.sender} src={null} />
      ) : (
        <Avatar>
          <AvatarFallback className="bg-primary type-caption-medium text-primary-foreground">
            {message.from === "support" ? "DH" : initials(message.sender)}
          </AvatarFallback>
        </Avatar>
      )}
      <div
        className={cn("flex max-w-[85%] min-w-0 flex-col gap-1.5 sm:max-w-md", ours && "items-end")}
      >
        <p className={cn("type-caption text-fg-caption", ours && "text-right")}>
          <span className="type-caption-semibold text-fg-heading">{message.sender}</span>
          {who && ` · ${who}`} · {formatTime(new Date(message.sentAt))}
        </p>
        <div
          className={cn(
            "flex max-w-full flex-col items-start gap-2 rounded-lg px-3 py-2.5 type-body-sm-regular",
            ours
              ? "rounded-tr-none bg-primary text-primary-foreground"
              : "rounded-tl-none border bg-background text-fg-heading",
          )}
        >
          <p className="max-w-full break-words whitespace-pre-wrap">{message.body}</p>
          {message.attachment && (
            <span
              className={cn(
                "flex max-w-full items-center gap-1.5 rounded-sm px-2 py-1 type-caption",
                ours ? "bg-white/15" : "bg-line",
              )}
            >
              <PaperclipIcon aria-hidden className="size-3.5 shrink-0" />
              <span className="truncate">{message.attachment.name}</span>
              <span className="shrink-0">· {formatExactFileSize(message.attachment.size)}</span>
            </span>
          )}
        </div>
      </div>
    </li>
  );
}
