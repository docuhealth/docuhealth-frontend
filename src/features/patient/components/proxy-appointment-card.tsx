import { ClockIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import type { ProfileExtras } from "@/features/patient/api/pending-profiles";
import { AppointmentStatusTag } from "@/features/patient/components/appointment-status-tag";
import { DateBlock } from "@/features/patient/components/date-block";
import { whenLabel } from "@/features/patient/lib/appointments";
import { notYet } from "@/features/patient/lib/not-yet";

/**
 * The next appointment of someone the patient is a proxy for: date tile, clinician, department
 * and facility, when, its status, View details, and Reschedule when they may book (`canBook`).
 * TODO(api): no endpoint reads or changes another patient's appointments.
 */
export function ProxyAppointmentCard({
  appointment,
  canBook,
}: {
  appointment: NonNullable<ProfileExtras["nextAppointment"]>;
  canBook: boolean;
}) {
  const title = appointment.clinician ?? appointment.department ?? "Appointment";
  return (
    <article
      aria-label={title}
      className="flex flex-wrap items-center gap-4 rounded-xl border bg-card p-4"
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <DateBlock at={appointment.at} status={appointment.status} size="lg" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <h3 className="truncate type-h5 text-fg-heading">{title}</h3>
            <AppointmentStatusTag status={appointment.status} />
          </div>
          <p className="truncate type-caption text-fg-body">
            {[appointment.department, appointment.facility].filter(Boolean).join(" · ")}
          </p>
          <p className="flex items-center gap-1 type-caption text-fg-caption">
            <ClockIcon aria-hidden className="size-3.5" />
            {whenLabel(appointment.at)}
          </p>
        </div>
      </div>
      <div className="flex gap-3 *:h-10 *:px-5">
        <Button
          variant="outline"
          className="type-heading-sm"
          onClick={notYet("Viewing their appointment")}
        >
          View details
        </Button>
        {canBook && (
          <Button className="type-heading-sm" onClick={notYet("Rescheduling for them")}>
            Reschedule
          </Button>
        )}
      </div>
    </article>
  );
}
