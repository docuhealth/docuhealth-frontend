import { Tag, type TagTone } from "@/components/dashboard/tag";
import {
  type ScanRecord,
  scanProgressLabels,
  type ScanOrder,
  type UploadStatus,
  uploadStatusLabels,
} from "@/features/radiologist/api/schemas";
import { orderStatus } from "@/features/radiologist/lib/stage";
import { formatShortTimeAgo } from "@/lib/format";

const uploadTones = {
  successful: "success",
  processing: "warning",
  failed: "error",
} as const satisfies Record<UploadStatus, TagTone>;

/** Whether an uploaded result went through. */
export function UploadStatusTag({ status }: { status: UploadStatus }) {
  return <Tag tone={uploadTones[status]}>{uploadStatusLabels[status]}</Tag>;
}

/**
 * Where a scan order stands: a pending one is "New" until the radiologist opens it, then shows
 * how long it has waited ("3d ago"); one in progress says why it's under way ("Appt").
 */
export function ScanStatusTag({ record, now }: { record: ScanRecord; now: Date }) {
  switch (record.stage) {
    case "pending":
      return record.seen ? (
        <Tag tone="neutral">{formatShortTimeAgo(new Date(record.requestedAt), now)}</Tag>
      ) : (
        <Tag tone="success">New</Tag>
      );
    case "in_progress": {
      if (record.review) return <ScanStageTag order={record} />;
      return (
        <Tag tone="warning">
          {record.progress ? scanProgressLabels[record.progress] : "In progress"}
        </Tag>
      );
    }
    case "completed":
      return <Tag tone="success">Completed</Tag>;
    case "rejected":
      return <Tag tone="error">Rejected</Tag>;
  }
}

/** Where an order stands, in a word. */
export function ScanStageTag({ order }: { order: Pick<ScanOrder, "stage" | "review"> }) {
  const { label, tone } = orderStatus(order);
  return <Tag tone={tone}>{label}</Tag>;
}
