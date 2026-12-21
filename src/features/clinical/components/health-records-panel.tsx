import type { RecordVisit } from "@/features/clinical/api/health-records";
import { HealthRecordSection } from "@/features/clinical/components/health-record-section";

/**
 * The patient's allergies, conditions, blood group and genotype, recorded and checked during the
 * visit. The patient sees them on their Health page.
 */
export function HealthRecordsPanel({
  hin,
  visit,
  staff,
}: {
  hin: string;
  visit: RecordVisit;
  staff: "doctor" | "nurse";
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <HealthRecordSection hin={hin} kind="allergies" visit={visit} staff={staff} />
      <HealthRecordSection hin={hin} kind="conditions" visit={visit} staff={staff} />
      <HealthRecordSection hin={hin} kind="blood-groups" visit={visit} staff={staff} />
      <HealthRecordSection hin={hin} kind="genotypes" visit={visit} staff={staff} />
    </div>
  );
}
