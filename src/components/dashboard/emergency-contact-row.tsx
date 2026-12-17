import { FirstAidIcon } from "@phosphor-icons/react";
import { InfoRow } from "@/components/dashboard/profile-card";

/**
 * "Emergency contact" in a patient's details for staff: who the patient gave to call, read-only.
 * "—" when there's none (patients from before it was asked, 16 Dec handoff).
 */
export function EmergencyContactRow({
  contact,
}: {
  contact: { name: string; phone: string | null } | null;
}) {
  return (
    <InfoRow icon={<FirstAidIcon />} label="Emergency contact">
      {contact ? [contact.name, contact.phone].filter(Boolean).join(" · ") : "—"}
    </InfoRow>
  );
}
