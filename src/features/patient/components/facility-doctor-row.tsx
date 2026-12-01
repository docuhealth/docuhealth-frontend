import { PersonAvatar } from "@/components/dashboard/person-avatar";
import type { FacilityDoctor } from "@/features/patient/lib/facilities";
import { formatDayMonth } from "@/lib/format";

/** A doctor seen at a facility: initials, name, specialty and when they were last seen. */
export function FacilityDoctorRow({ doctor }: { doctor: FacilityDoctor }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <PersonAvatar name={doctor.name.replace(/^Dr\.\s*/, "")} src={null} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate type-body-sm-medium text-fg-heading">{doctor.name}</span>
        <span className="truncate type-caption text-fg-caption">
          {[doctor.specialty, `Last seen ${formatDayMonth(new Date(doctor.lastSeen))}`]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
    </li>
  );
}
