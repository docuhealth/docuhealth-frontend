import { Tag, type TagTone } from "@/components/dashboard/tag";
import {
  type ResultFlag,
  resultFlagLabels,
  type TestRecord,
  testProgressLabels,
  type TestStage,
} from "@/features/lab-scientist/api/schemas";
import { stageStatusLabels, stageTones } from "@/features/lab-scientist/lib/stage";
import { formatShortTimeAgo } from "@/lib/format";

/**
 * Where a test order stands: a pending (or rejected) one is "New" until the lab opens it, then
 * shows how long ago it came in ("3d ago"); one in progress says why it's under way ("Appt").
 */
export function TestStatusTag({ record, now }: { record: TestRecord; now: Date }) {
  switch (record.stage) {
    case "pending":
    case "rejected":
      return record.seen ? (
        <Tag tone="neutral">{formatShortTimeAgo(new Date(record.requestedAt), now)}</Tag>
      ) : (
        <Tag tone="success">New</Tag>
      );
    case "in_progress":
      return (
        <Tag tone="warning">
          {record.progress ? testProgressLabels[record.progress] : "In progress"}
        </Tag>
      );
    case "completed":
      return <Tag tone="success">Completed</Tag>;
  }
}

/** Where an order stands, in a word. */
export function TestStageTag({ stage }: { stage: TestStage }) {
  return <Tag tone={stageTones[stage]}>{stageStatusLabels[stage]}</Tag>;
}

/** A result waiting for approval. */
export function PendingTag() {
  return <Tag tone="warning">Pending</Tag>;
}

const flagTones = {
  normal: "success",
  low: "warning",
  high: "warning",
  critical_low: "error",
  critical_high: "error",
} as const satisfies Record<ResultFlag, TagTone>;

/** How a result compares with its reference range; `range` words a normal one "Normal range". */
export function FlagTag({ flag, range }: { flag: ResultFlag; range?: boolean }) {
  return (
    <Tag tone={flagTones[flag]} dot={!range}>
      {range && flag === "normal" ? "Normal range" : resultFlagLabels[flag]}
    </Tag>
  );
}
