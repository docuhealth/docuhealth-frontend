import { PaperclipIcon, XIcon } from "@phosphor-icons/react";
import { useRef } from "react";
import { ATTACHMENT_ACCEPT } from "@/features/hospital-admin/lib/support";
import { formatExactFileSize } from "@/lib/format";
import { cn } from "@/lib/utils";

/** One optional file, as a box the size of the form's inputs: click to choose, ✕ to take it off. */
export function SupportAttachmentField({
  id,
  file,
  onFileChange,
  invalid,
}: {
  id: string;
  file: File | null;
  onFileChange: (file: File | null) => void;
  invalid?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div
      className={cn(
        "flex h-12 items-center gap-2 rounded-md border bg-card pr-2 has-[button:focus-visible]:border-ring has-[button:focus-visible]:ring-3 has-[button:focus-visible]:ring-ring/50",
        invalid && "border-destructive",
      )}
    >
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="flex h-full min-w-0 flex-1 items-center gap-2 pl-3 text-left type-body-sm-regular outline-none"
      >
        {file ? (
          <>
            <PaperclipIcon aria-hidden className="size-4 shrink-0 text-fg-caption" />
            <span className="truncate text-fg-heading">{file.name}</span>
            <span className="shrink-0 text-fg-caption">{formatExactFileSize(file.size)}</span>
          </>
        ) : (
          <span className="truncate text-muted-foreground">
            Upload a screenshot · PNG, JPG or PDF up to 10MB
          </span>
        )}
      </button>
      {file && (
        <button
          type="button"
          onClick={() => onFileChange(null)}
          aria-label={`Remove ${file.name}`}
          className="grid size-7 shrink-0 place-content-center rounded-md text-fg-caption transition-colors hover:bg-muted hover:text-fg-body"
        >
          <XIcon className="size-4" />
        </button>
      )}
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={ATTACHMENT_ACCEPT}
        aria-invalid={invalid}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const chosen = event.target.files?.[0];
          if (chosen) onFileChange(chosen);
          // Let the same file be picked again after it's removed.
          event.target.value = "";
        }}
      />
    </div>
  );
}
