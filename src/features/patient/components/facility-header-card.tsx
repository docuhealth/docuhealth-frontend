import type { ReactNode } from "react";
import { FacilityTile } from "@/features/patient/components/facility-tile";
import type { FacilityView } from "@/features/patient/lib/facilities";

/** A facility's card: its photo or initials, name and a line, with anything else below. */
export function FacilityHeaderCard({
  facility,
  line,
  children,
}: {
  facility: FacilityView;
  line: string;
  children?: ReactNode;
}) {
  return (
    <section aria-label={facility.name} className="rounded-xl border bg-card p-4">
      <div className="flex items-center gap-3">
        <FacilityTile name={facility.name} photoUrl={facility.photoUrl} size="lg" />
        <div className="flex min-w-0 flex-col">
          <h2 className="truncate type-h5 text-fg-heading">{facility.name}</h2>
          <p className="truncate type-caption text-fg-caption">{line}</p>
        </div>
      </div>
      {children && <div className="mt-4 border-t pt-4">{children}</div>}
    </section>
  );
}
