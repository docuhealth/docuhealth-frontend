import type { Condition } from "@/features/patient/api/health-records";
import { Tag } from "@/features/patient/components/tag";
import { conditionStatusLabel } from "@/features/patient/lib/conditions";

/** A condition's state: Active (or Came back) in red, Resolved in green, the rest in grey. */
export function ConditionStatusTag({ condition }: { condition: Condition }) {
  const label = conditionStatusLabel(condition);
  if (condition.active) return <Tag tone="error">{label}</Tag>;
  return (
    <Tag tone={condition.status === "resolved" && !condition.refuted ? "success" : "neutral"}>
      {label}
    </Tag>
  );
}
