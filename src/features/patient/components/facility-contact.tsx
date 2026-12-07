import { ClockIcon, MapPinIcon, PhoneIcon } from "@phosphor-icons/react";
import { RecordList } from "@/features/patient/components/patient-ui";
import { RelatedRow } from "@/features/patient/components/related-row";
import type { FacilityContactInfo } from "@/features/patient/lib/use-facilities";

/**
 * "Contact & hours": the facility's address, phone (a `tel:` link) and opening hours, "—" for
 * what isn't known. TODO(api): hours are pending (api/pending-facilities.ts).
 */
export function FacilityContact({ contact }: { contact: FacilityContactInfo }) {
  const { phone } = contact;
  return (
    <RecordList label="Contact & hours">
      <RelatedRow icon={<MapPinIcon />} title={contact.address ?? "—"} detail="Address" wrap />
      <RelatedRow
        icon={<PhoneIcon />}
        title={phone ?? "—"}
        detail="Phone"
        href={phone ? `tel:${phone.replaceAll(" ", "")}` : undefined}
      />
      <RelatedRow
        icon={<ClockIcon />}
        title={contact.hours ?? "—"}
        wrap
        detail={contact.hoursNote ?? "Hours"}
      />
    </RecordList>
  );
}
