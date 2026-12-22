import { ScanIcon } from "@phosphor-icons/react";
import { PrivateImage } from "@/components/private-image";
import { cn } from "@/lib/utils";
import type { PrivateFile } from "@/lib/private-files";

/** One scan image on the viewer's dark ground; "Image unavailable" when it can't be shown. */
export function ScanImage({
  image,
  alt,
  className,
  onRetry,
}: {
  image: PrivateFile;
  /** "" where the button or link around it already names the image. */
  alt: string;
  className?: string;
  /** Read the scan again, for a new link. */
  onRetry?: () => void;
}) {
  return (
    <PrivateImage
      src={image.url}
      alt={alt}
      className={cn("object-contain", className)}
      fallback={
        <span className="flex flex-col items-center justify-center gap-2 p-2 text-white/70">
          <ScanIcon aria-hidden className={onRetry ? "size-12" : "size-6"} />
          {onRetry && (
            <span className="flex gap-2 type-body-sm-regular">
              Image unavailable
              <button type="button" onClick={onRetry} className="text-white underline">
                Try again
              </button>
            </span>
          )}
        </span>
      }
    />
  );
}
