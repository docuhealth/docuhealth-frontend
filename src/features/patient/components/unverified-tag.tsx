import { Tag } from "@/features/patient/components/tag";

/** "Unverified": a health record no doctor has confirmed yet (added by the patient or a nurse). */
export function UnverifiedTag() {
  return <Tag tone="warning">Unverified</Tag>;
}
