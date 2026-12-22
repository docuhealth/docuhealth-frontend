import { FilePdfIcon, ImageIcon } from "@phosphor-icons/react";
import { FileUnavailable } from "@/components/file-unavailable";
import type { PrivateFile } from "@/lib/private-files";

/** Private files as links, each opening in a new tab; one without a link offers a retry. */
export function PrivateFileList({
  files,
  onRetry,
}: {
  files: Pick<PrivateFile, "id" | "name" | "kind" | "url">[];
  /** Read the record again, for new links. */
  onRetry: () => void;
}) {
  const tile = "inline-flex max-w-full items-center gap-1.5 rounded-md border px-3 py-1.5";
  return (
    <ul className="flex flex-wrap gap-2">
      {files.map((file) => {
        const Icon = file.kind === "pdf" ? FilePdfIcon : ImageIcon;
        const label = (
          <>
            <Icon className="size-4 shrink-0" aria-hidden />
            <span className="min-w-0 wrap-anywhere">{file.name}</span>
          </>
        );
        return (
          <li key={file.id} className="max-w-full">
            {file.url ? (
              <a
                href={file.url}
                target="_blank"
                rel="noreferrer"
                className={`${tile} type-body-sm-regular text-primary hover:bg-muted`}
              >
                {label}
              </a>
            ) : (
              <span className={`${tile} flex-wrap type-body-sm-regular text-fg-body`}>
                {label}
                <FileUnavailable onRetry={onRetry} />
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
