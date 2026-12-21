import { WarningIcon } from "@phosphor-icons/react";
import type { Allergy, Severity } from "@/features/patient/api/health-records";
import { AllergySeverityTag } from "@/features/patient/components/allergy-severity-tag";
import { RecordRow } from "@/features/patient/components/patient-ui";
import { UnverifiedTag } from "@/features/patient/components/unverified-tag";
import { allergyLine, allergySource } from "@/features/patient/lib/allergies";
import { dated } from "@/features/patient/lib/dated";
import { cn } from "@/lib/utils";

const tiles: Record<Severity, string> = {
  severe: "bg-error-100 text-error-500",
  moderate: "bg-warning-100 text-warning-500",
  mild: "bg-line text-fg-body",
};

/**
 * One allergy: a warning tinted by how severe it is, what it is, where it was recorded, and
 * "Unverified" until a doctor confirms it.
 */
export function AllergyRow({ allergy }: { allergy: Allergy }) {
  return (
    <RecordRow
      icon={
        <span
          className={cn(
            "grid size-9 place-content-center rounded-md",
            allergy.severity ? tiles[allergy.severity] : tiles.mild,
          )}
        >
          <WarningIcon />
        </span>
      }
      title={allergy.name}
      detail={allergyLine(allergy)}
      meta={[allergySource(allergy), dated(allergy.at)].filter(Boolean).join(" · ")}
      status={
        <span className="flex flex-wrap justify-end gap-1">
          {!allergy.verified && !allergy.refuted && <UnverifiedTag />}
          <AllergySeverityTag severity={allergy.severity} />
        </span>
      }
      to="/patient/health/allergies/$allergyId"
      params={{ allergyId: allergy.id }}
    />
  );
}
