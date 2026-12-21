import type { ReceivedShare } from "@/features/shared-records/api/shared-records";
import { ageOn, formatDay, formatHin } from "@/lib/format";

/** "HIN 5519 0000 0117 · Female · 34 yrs": who the shared record belongs to. */
export function patientLine(share: ReceivedShare, now = new Date()) {
  const { hin, gender, dob } = share.patient;
  const age = dob ? ageOn(new Date(dob), now) : null;
  return [
    `HIN ${formatHin(hin)}`,
    gender && gender.charAt(0).toUpperCase() + gender.slice(1),
    age !== null && Number.isFinite(age) ? `${age} yrs` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** "Until 20 Jan 2027", or "No end date". */
export function untilLine(share: ReceivedShare) {
  return share.endsAt ? `Until ${formatDay(new Date(share.endsAt))}` : "No end date";
}
