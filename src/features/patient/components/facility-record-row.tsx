import { FacilityKindIcon } from "@/features/patient/components/facility-kind-icon";
import { RecordRow } from "@/features/patient/components/patient-ui";
import { Tag } from "@/features/patient/components/tag";
import {
  type FacilityRecord,
  type FacilityRecordKind,
  recordDate,
} from "@/features/patient/lib/facilities";

/** One record at a facility: its icon, title and line, its date and "New", opening its page. */
export function FacilityRecordRow({
  kind,
  record,
}: {
  kind: FacilityRecordKind;
  record: FacilityRecord;
}) {
  const props = {
    icon: <FacilityKindIcon kind={kind} />,
    title: record.title,
    meta: record.caption,
    status: (
      <span className="flex shrink-0 flex-col items-end gap-1">
        <span className="type-caption text-fg-caption">{recordDate(record.at)}</span>
        {record.isNew && <Tag tone="success">New</Tag>}
      </span>
    ),
  };
  const opens = record.opens;
  if (opens?.page === "result")
    return (
      <RecordRow
        {...props}
        to="/patient/health/results/$resultId"
        params={{ resultId: opens.id }}
      />
    );
  if (opens?.page === "scan")
    return (
      <RecordRow {...props} to="/patient/health/scans/$scanId" params={{ scanId: opens.id }} />
    );
  if (opens?.page === "visit")
    return (
      <RecordRow {...props} to="/patient/health/visits/$visitId" params={{ visitId: opens.id }} />
    );
  return <RecordRow {...props} />;
}
