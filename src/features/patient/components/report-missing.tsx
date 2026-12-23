import { FlagIcon } from "@phosphor-icons/react";
import { PatientEmpty } from "@/features/patient/components/patient-empty";

/** There's no such report, or it's about someone else's record. */
export function ReportMissing() {
  return (
    <PatientEmpty
      icon={<FlagIcon />}
      title="Report not found"
      description="Everything you’ve sent is listed on the Help & support page."
    />
  );
}
