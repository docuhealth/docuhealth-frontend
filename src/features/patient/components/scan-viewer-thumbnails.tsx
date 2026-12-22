import { SectionLabel } from "@/features/patient/components/patient-ui";
import { ScanImage } from "@/features/patient/components/scan-image";
import type { PrivateFile } from "@/lib/private-files";
import { cn } from "@/lib/utils";

/** The viewer's image list: a dark tile per image, the open one outlined in brand. */
export function ScanViewerThumbnails({
  images,
  value,
  onChange,
}: {
  images: PrivateFile[];
  value: number;
  onChange: (image: number) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <SectionLabel>Images ({images.length})</SectionLabel>
      <ul className="grid grid-cols-2 gap-2 lg:grid-cols-1">
        {images.map((file, index) => {
          const image = index + 1;
          return (
            <li key={file.id}>
              <button
                type="button"
                aria-label={`Image ${image}`}
                aria-pressed={image === value}
                onClick={() => onChange(image)}
                className={cn(
                  "flex h-25 w-full items-center justify-center overflow-hidden rounded-lg border-2 bg-fg-heading",
                  image === value ? "border-primary" : "border-transparent hover:border-white/30",
                )}
              >
                <ScanImage image={file} alt="" className="size-full" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
