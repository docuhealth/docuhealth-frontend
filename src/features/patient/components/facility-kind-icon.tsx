import { FileTextIcon, FlaskIcon, PillIcon, ScanIcon } from "@phosphor-icons/react";
import type { FacilityRecordKind } from "@/features/patient/lib/facilities";

const icons = {
  "lab-results": FlaskIcon,
  prescriptions: PillIcon,
  imaging: ScanIcon,
  notes: FileTextIcon,
};

/** The icon for a kind of facility record: a flask, a pill, a scan or a document. */
export function FacilityKindIcon({ kind }: { kind: FacilityRecordKind }) {
  const Icon = icons[kind];
  return <Icon aria-hidden />;
}
