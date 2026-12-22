import { Link } from "@tanstack/react-router";
import { ScanCard } from "@/features/patient/components/scan-card";
import { ScanImage } from "@/features/patient/components/scan-image";
import { plural } from "@/lib/format";
import type { PrivateFile } from "@/lib/private-files";

/** A ready scan's images as dark thumbnails, each opening the viewer on it. */
export function ScanImagesCard({ scanId, images }: { scanId: string; images: PrivateFile[] }) {
  return (
    <ScanCard title={`Images (${images.length})`}>
      <ul className="flex flex-wrap gap-2">
        {images.map((image, index) => (
          <li key={image.id}>
            <Link
              to="/patient/health/scans/$scanId/viewer"
              params={{ scanId }}
              search={{ image: index + 1 }}
              aria-label={`Open image ${index + 1}`}
              className="grid size-19 place-content-center overflow-hidden rounded-lg bg-fg-heading transition-opacity hover:opacity-90"
            >
              <ScanImage image={image} alt="" className="size-19" />
            </Link>
          </li>
        ))}
      </ul>
      <p className="type-caption text-fg-caption">
        {plural(images.length, "image")} · Tap to open the viewer
      </p>
    </ScanCard>
  );
}
