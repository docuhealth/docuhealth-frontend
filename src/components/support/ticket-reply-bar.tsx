import { PaperclipIcon, XIcon } from "@phosphor-icons/react";
import { type FormEvent, type KeyboardEvent, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { getErrorMessage } from "@/lib/api";
import {
  ATTACHMENT_ACCEPT,
  attachmentOf,
  attachmentProblem,
  type TicketReply,
} from "@/lib/facility-tickets";
import { formatExactFileSize } from "@/lib/format";

/**
 * "Write a reply to …" under a ticket's conversation, with one file if it helps. Enter sends,
 * Shift+Enter starts a new line; what's typed stays if `onSend` couldn't send it.
 */
export function TicketReplyBar({
  to,
  onSend,
}: {
  /** Who reads it, e.g. "DocuHealth Support". */
  to: string;
  onSend: (reply: TicketReply) => Promise<unknown>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const message = text.trim();

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    if (!message || sending) return;
    setSending(true);
    try {
      await onSend({ message, attachment: attachmentOf(file) });
      setText("");
      setFile(null);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSending(false);
    }
  }

  function keyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submit();
    }
  }

  function attach(chosen: File | undefined) {
    if (!chosen) return;
    const problem = attachmentProblem(chosen);
    if (problem) toast.error(`${problem}.`);
    else setFile(chosen);
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-2 rounded-lg border bg-background p-2 focus-within:border-ring"
    >
      {/* On phones the box has the row to itself, with its buttons under it. */}
      <div className="flex flex-wrap items-end gap-2 sm:flex-nowrap">
        <Textarea
          aria-label={`Reply to ${to}`}
          placeholder={`Write a reply to ${to}…`}
          rows={1}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={keyDown}
          className="max-h-40 min-h-10 basis-full resize-none border-0 bg-transparent px-2 py-2.5 type-body-sm-regular focus-visible:ring-0"
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Attach a file"
          onClick={() => inputRef.current?.click()}
          className="ml-auto size-10 shrink-0 text-fg-caption"
        >
          <PaperclipIcon className="size-5" />
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept={ATTACHMENT_ACCEPT}
          aria-label="File to attach"
          className="sr-only"
          tabIndex={-1}
          onChange={(event) => {
            attach(event.target.files?.[0]);
            // Let the same file be picked again after it's removed.
            event.target.value = "";
          }}
        />
        <Button
          type="submit"
          loading={sending}
          disabled={!message}
          className="h-10 shrink-0 px-5 type-heading-sm"
        >
          Send
        </Button>
      </div>
      {file && (
        <p className="flex min-w-0 items-center gap-2 px-2 pb-1 type-caption text-fg-body">
          <PaperclipIcon aria-hidden className="size-3.5 shrink-0" />
          <span className="truncate">{file.name}</span>
          <span className="shrink-0 text-fg-caption">{formatExactFileSize(file.size)}</span>
          <button
            type="button"
            aria-label={`Remove ${file.name}`}
            onClick={() => setFile(null)}
            className="grid size-6 shrink-0 place-content-center rounded-md text-fg-caption hover:bg-muted hover:text-fg-body"
          >
            <XIcon className="size-3.5" />
          </button>
        </p>
      )}
    </form>
  );
}
