import { ClockIcon, MapPinIcon, PhoneIcon } from "@phosphor-icons/react";
import type { FacilityDetail } from "@/features/patient/api/pending-facilities";
import { RecordList } from "@/features/patient/components/patient-ui";
import { RelatedRow } from "@/features/patient/components/related-row";

/**
 * "Contact & hours": the facility's address, phone (a `tel:` link) and opening hours, "—" for
 * what isn't known. TODO(api): all three are pending (api/pending-facilities.ts).
 */
export function FacilityContact({ detail }: { detail: FacilityDetail | null }) {
  const phone = detail?.phone ?? null;
  return (
    <RecordList label="Contact & hours">
      <RelatedRow icon={<MapPinIcon />} title={detail?.address ?? "—"} detail="Address" wrap />
      <RelatedRow
        icon={<PhoneIcon />}
        title={phone ?? "—"}
        detail="Phone"
        href={phone ? `tel:${phone.replaceAll(" ", "")}` : undefined}
      />
      <RelatedRow
        icon={<ClockIcon />}
        title={detail?.hours ?? "—"}
        wrap
        detail={detail?.hoursNote ?? "Hours"}
      />
    </RecordList>
  );
}
