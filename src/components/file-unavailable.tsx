import { cn } from "@/lib/utils";

/** In place of a file that has no link or didn't load: say so, and offer to read it again. */
export function FileUnavailable({
  onRetry,
  className,
}: {
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex flex-wrap items-center justify-center gap-x-2 gap-y-1 type-body-sm-regular text-fg-caption",
        className,
      )}
    >
      File unavailable
      {onRetry && (
        <button type="button" onClick={onRetry} className="type-link-sm text-primary underline">
          Try again
        </button>
      )}
    </span>
  );
}
