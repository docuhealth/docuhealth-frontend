import { PrivateFileList } from "@/components/private-file-list";
import { PrivateImage } from "@/components/private-image";
import { FileUnavailable } from "@/components/file-unavailable";
import type { PrivateFile } from "@/lib/private-files";

/** A shared scan report's images, each opening full size in a new tab, then any other files. */
export function SharedFiles({ files, onRetry }: { files: PrivateFile[]; onRetry: () => void }) {
  const images = files.filter((file) => file.kind === "images");
  const others = files.filter((file) => file.kind !== "images");
  return (
    <div className="flex flex-col gap-3">
      {images.length > 0 && (
        <ul aria-label="Images" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {images.map((file, index) => (
            <li key={file.id}>
              <PrivateImageLink file={file} label={`Image ${index + 1}`} onRetry={onRetry} />
            </li>
          ))}
        </ul>
      )}
      {others.length > 0 && <PrivateFileList files={others} onRetry={onRetry} />}
    </div>
  );
}

function PrivateImageLink({
  file,
  label,
  onRetry,
}: {
  file: PrivateFile;
  label: string;
  onRetry: () => void;
}) {
  const unavailable = (
    <FileUnavailable onRetry={onRetry} className="aspect-4/3 rounded-lg border p-3" />
  );
  if (!file.url) return unavailable;
  return (
    <a href={file.url} target="_blank" rel="noreferrer" className="block hover:opacity-90">
      <PrivateImage
        src={file.url}
        alt={label}
        className="aspect-4/3 w-full rounded-lg border bg-fg-heading object-contain"
        fallback={<span className="type-body-sm-regular text-primary underline">{label}</span>}
      />
    </a>
  );
}
