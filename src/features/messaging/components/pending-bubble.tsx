import { WarningCircleIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** A message being sent: shown at once, "Sending…", or "Not sent" with Retry and Remove. */
export type PendingMessage = { clientId: string; body: string; status: "sending" | "failed" };

export function PendingBubble({
  message,
  onRetry,
  onRemove,
}: {
  message: PendingMessage;
  onRetry: () => void;
  onRemove: () => void;
}) {
  const failed = message.status === "failed";
  return (
    <li className="flex flex-col items-end gap-1">
      <p
        className={cn(
          "max-w-[85%] rounded-xl bg-brand-50 px-3 py-2 type-body-sm-regular break-words whitespace-pre-wrap text-fg-heading sm:mr-8 sm:max-w-md",
          !failed && "opacity-70",
        )}
      >
        {message.body}
      </p>
      {failed ? (
        <span className="flex items-center gap-1 pr-8 type-caption text-error-500">
          <WarningCircleIcon aria-hidden className="size-4" />
          Not sent.
          <Button
            variant="link"
            size="sm"
            className="h-auto p-0 type-caption-medium"
            onClick={onRetry}
          >
            Retry
          </Button>
          ·
          <Button
            variant="link"
            size="sm"
            className="h-auto p-0 type-caption-medium text-fg-caption"
            onClick={onRemove}
          >
            Remove
          </Button>
        </span>
      ) : (
        <span className="pr-8 type-caption text-fg-caption">Sending…</span>
      )}
    </li>
  );
}
