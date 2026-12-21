import type { SharedEntry } from "@/features/shared-records/api/shared-records";
import { SharedDetail } from "@/features/shared-records/components/shared-detail";
import { SharedEntryCard } from "@/features/shared-records/components/shared-entry-card";
import { SharedLines } from "@/features/shared-records/components/shared-lines";
import { SharedLabValues } from "@/features/shared-records/components/shared-lab-values";
import { formatDay } from "@/lib/format";

/** One entry of a shared record, laid out for its type (a result, a scan report, a medicine…). */
export function SharedEntryView({ entry }: { entry: SharedEntry }) {
  const record = entry.record;
  if (!record) return null;
  const card = { at: entry.at, facility: entry.facility };
  switch (record.kind) {
    case "lab":
      return (
        <SharedEntryCard title="Lab result" by={record.by} {...card}>
          <SharedLabValues values={record.values} />
          <dl className="flex flex-col gap-2">
            <SharedDetail label="Interpretation">{record.interpretation}</SharedDetail>
            <SharedDetail label="Notes">{record.notes}</SharedDetail>
          </dl>
        </SharedEntryCard>
      );
    case "scan":
      return (
        <SharedEntryCard title="Radiology report" by={record.by} {...card}>
          <dl className="flex flex-col gap-2">
            <SharedDetail label="Why it was done">{record.indication}</SharedDetail>
            <SharedDetail label="Findings">
              <SharedLines lines={record.findings} />
            </SharedDetail>
            <SharedDetail label="Impression">
              <SharedLines lines={record.impression} />
            </SharedDetail>
            <SharedDetail label="Recommendation">
              <SharedLines lines={record.recommendation} />
            </SharedDetail>
            <SharedDetail label="Comment">{record.comment}</SharedDetail>
            <SharedDetail label="Images">
              {/* TODO(api): a shared scan's images can't be opened yet; only the count comes. */}
              {record.images > 0 ? `${record.images} (not shared)` : null}
            </SharedDetail>
          </dl>
        </SharedEntryCard>
      );
    case "drug":
      return (
        <SharedEntryCard title={record.name} {...card}>
          {record.how && <p className="type-body-sm-regular text-fg-body">{record.how}</p>}
        </SharedEntryCard>
      );
    case "note":
      return (
        <SharedEntryCard title="Visit note" by={record.by} {...card}>
          <dl className="flex flex-col gap-2">
            <SharedDetail label="Complaint">{record.complaint}</SharedDetail>
            <SharedDetail label="History">{record.history}</SharedDetail>
            <SharedDetail label="Diagnosis">{record.diagnosis}</SharedDetail>
            <SharedDetail label="Other possible diagnoses">{record.differential}</SharedDetail>
            <SharedDetail label="Treatment plan">
              <SharedLines lines={record.plan} />
            </SharedDetail>
            <SharedDetail label="Care instructions">
              <SharedLines lines={record.instructions} />
            </SharedDetail>
            <SharedDetail label="Patient education">{record.education}</SharedDetail>
          </dl>
        </SharedEntryCard>
      );
    case "discharge":
      return (
        <SharedEntryCard title="Discharge" by={record.by} {...card}>
          <dl className="flex flex-col gap-2">
            <SharedDetail label="Follow-up">
              {[record.clinic, record.date && formatDay(new Date(record.date)), record.time]
                .filter(Boolean)
                .join(" · ")}
            </SharedDetail>
            <SharedDetail label="Instructions">{record.instructions}</SharedDetail>
          </dl>
        </SharedEntryCard>
      );
  }
}
