import { PaperPlaneRightIcon } from "@phosphor-icons/react";
import { type FormEvent, type KeyboardEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MESSAGE_MAX } from "@/features/messaging/lib/messages";
import { cn } from "@/lib/utils";

/**
 * "Write a message…" and Send. Enter sends, Shift+Enter starts a new line. Over 2,000 characters
 * (or while sends are paused after too many) Send is off.
 */
export function MessageComposer({
  onSend,
  paused,
}: {
  onSend: (body: string) => void;
  /** Why sending is paused for a moment, if it is. */
  paused?: string | null;
}) {
  const [text, setText] = useState("");
  const body = text.trim();
  const tooLong = body.length > MESSAGE_MAX;
  const canSend = !!body && !tooLong && !paused;

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (!canSend) return;
    onSend(body);
    setText("");
  }

  function keyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-1 border-t bg-card px-3 py-3 sm:px-4">
      <div className="flex items-end gap-2">
        <Textarea
          aria-label="Message"
          placeholder="Write a message…"
          rows={1}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={keyDown}
          aria-invalid={tooLong}
          className="max-h-40 min-h-11 flex-1 resize-none bg-background type-body-sm-regular"
        />
        <Button type="submit" size="icon-lg" className="size-11 shrink-0" disabled={!canSend}>
          <PaperPlaneRightIcon weight="fill" className="size-5" />
          <span className="sr-only">Send</span>
        </Button>
      </div>
      {(paused || body.length > MESSAGE_MAX - 200) && (
        <p className={cn("type-caption", tooLong || paused ? "text-error-500" : "text-fg-caption")}>
          {paused ?? `${body.length.toLocaleString()} / ${MESSAGE_MAX.toLocaleString()} characters`}
        </p>
      )}
    </form>
  );
}
