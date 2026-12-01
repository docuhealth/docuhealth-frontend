import { CaretRightIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import {
  type FacilityRecord,
  type FacilityRecordKind,
  latestLabel,
  recordSummary,
} from "@/features/patient/lib/facilities";

/** A kind of record in "Your records here": its icon and name, how many, what's new and latest. */
export function FacilityRecordTile({
  facilityId,
  kind,
  label,
  icon,
  records,
}: {
  facilityId: string;
  kind: FacilityRecordKind;
  label: string;
  icon: ReactNode;
  records: FacilityRecord[];
}) {
  const { count, newCount, latest } = recordSummary(records);
  const latestLine = latestLabel(latest);
  return (
    <Link
      to="/patient/health/facilities/$facilityId/$kind"
      params={{ facilityId, kind }}
      className="flex flex-col rounded-xl border bg-card p-1 transition-colors hover:border-primary/40"
    >
      <span className="flex items-center gap-2 px-3 py-2 type-caption text-fg-caption [&_svg]:size-4">
        {icon}
        {label}
      </span>
      <span className="flex flex-col gap-1 rounded-lg bg-surface px-3 py-3">
        <span className="type-stat text-fg-heading">{count}</span>
        <span className="flex items-center gap-1.5 type-caption text-fg-caption">
          {newCount > 0 && <span className="text-success-700">{newCount} new</span>}
          {newCount > 0 && latestLine && <span aria-hidden>·</span>}
          <span className="flex-1 truncate">{latestLine ?? (newCount ? "" : "Nothing yet")}</span>
          <CaretRightIcon aria-hidden className="size-4 shrink-0" />
        </span>
      </span>
    </Link>
  );
}
