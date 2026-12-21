import type { CarePlan } from "@/features/patient/api/health-records";
import { Tag } from "@/features/patient/components/tag";
import { planStatusLabel } from "@/features/patient/lib/care-plans";

/** "Active" in green, "On hold" in amber; "Completed" or "Stopped" in grey. */
export function CarePlanStatusTag({ plan }: { plan: CarePlan }) {
  const tone =
    plan.status === "active" ? "success" : plan.status === "on_hold" ? "warning" : "neutral";
  return <Tag tone={tone}>{planStatusLabel(plan)}</Tag>;
}
