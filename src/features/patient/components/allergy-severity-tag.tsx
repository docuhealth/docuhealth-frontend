import type { Severity } from "@/features/patient/api/health-records";
import { severityLabel } from "@/features/patient/lib/allergies";
import { cn } from "@/lib/utils";

const tones: Record<Severity, string> = {
  severe: "bg-error-100 text-error-700",
  moderate: "bg-warning-100 text-warning-700",
  mild: "bg-line text-fg-body",
};

/** "Severe" on red, "Moderate" on amber, "Mild" on grey, without a dot; nothing when unknown. */
export function AllergySeverityTag({ severity }: { severity: Severity | null }) {
  if (!severity) return null;
  return (
    <span className={cn("rounded-md px-2 py-0.5 type-caption-semibold", tones[severity])}>
      {severityLabel(severity)}
    </span>
  );
}
