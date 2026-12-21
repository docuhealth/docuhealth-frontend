import { StatusPill } from "@/components/dashboard/status-pill";
import type { HealthRecordKind } from "@/features/clinical/api/health-records";
import { RowMenu, type RowMenuItem } from "@/features/clinical/components/row-menu";
import {
  type AnyRecord,
  healthRecordKinds,
  recordSummary,
  reviewChoices,
  verificationLabels,
  verificationTones,
} from "@/features/clinical/lib/health-records";
import { formatDay } from "@/lib/format";

type Review = (typeof reviewChoices)[number][0];

/**
 * One allergy, condition, blood group or genotype: what it is, who recorded it where and when,
 * and whether a doctor has decided on it. The doctor can confirm or rule it out (or, for an
 * allergy, mark it likely); a nurse can correct it only until a doctor has decided on it.
 */
export function HealthRecordRow({
  record,
  staff,
  onCorrect,
  onReview,
  extraItems = [],
}: {
  record: AnyRecord;
  staff: "doctor" | "nurse";
  onCorrect: () => void;
  onReview: (review: Review) => void;
  /** More actions for this kind, first in the menu (the doctor's Diagnose). */
  extraItems?: RowMenuItem[];
}) {
  const { row, kind } = record;
  const { title, details } = recordSummary(record);
  const decided = row.verification === "confirmed" || row.verification === "refuted";
  const canCorrect = staff === "doctor" || !decided;
  const reviews =
    staff === "doctor"
      ? reviewChoices.filter(
          ([value]) =>
            value !== row.verification &&
            healthRecordKinds[kind as HealthRecordKind].reviews.includes(value),
        )
      : [];
  const recorded = [
    row.addedByPatient ? "Added by the patient" : row.recordedBy,
    row.facility,
    formatDay(new Date(row.at)),
  ].filter(Boolean);

  return (
    <li className="flex items-start gap-3 py-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          className={`type-body-sm-medium ${row.verification === "refuted" ? "text-fg-caption line-through" : "text-fg-heading"}`}
        >
          {title}
        </span>
        {details.some(Boolean) && (
          <span className="type-caption text-fg-body">{details.filter(Boolean).join(" · ")}</span>
        )}
        <span className="type-caption text-fg-caption">{recorded.join(" · ")}</span>
      </div>
      <StatusPill tone={verificationTones[row.verification]}>
        {verificationLabels[row.verification]}
      </StatusPill>
      <RowMenu
        label={`Actions: ${title}`}
        items={[
          ...extraItems,
          ...reviews.map(([value, label]) => ({ label, onSelect: () => onReview(value) })),
          ...(canCorrect ? [{ label: "Correct", onSelect: onCorrect }] : []),
        ]}
      />
    </li>
  );
}
