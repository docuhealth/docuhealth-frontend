import { useQuery } from "@tanstack/react-query";
import billsIconUrl from "@/assets/svgs/bills.svg";
import labResultIconUrl from "@/assets/svgs/lab-result.svg";
import medicationIconUrl from "@/assets/svgs/medication-pill.svg";
import type { Power } from "@/features/patient/api/family";
import { profileExtrasQuery } from "@/features/patient/api/pending-profiles";
import { PageHeading } from "@/features/patient/components/page-heading";
import { SectionLabel } from "@/features/patient/components/patient-ui";
import { UpcomingAppointmentCard } from "@/features/patient/components/upcoming-appointment-card";
import { appointmentsQuery } from "@/features/patient/api/queries";
import { nextAppointment } from "@/features/patient/lib/records";
import { ProxyPowerChips } from "@/features/patient/components/proxy-power-chips";
import { type RecordKind, RecordTile } from "@/features/patient/components/record-tile";
import { pronoun } from "@/features/patient/lib/family";
import { possessive, type ViewedPerson } from "@/features/patient/lib/profiles";
import { formatDayMonth } from "@/lib/format";

/**
 * The home of someone the patient is a proxy for: their next appointment (read with
 * `X-Acting-For`), what the grant lets the patient do, and the parts of their record it covers;
 * a part it doesn't is greyed out. TODO(api): the tiles' lines are pending data
 * (api/pending-profiles.ts).
 */
export function ProxyHome({ person }: { person: ViewedPerson }) {
  const profile = useQuery(profileExtrasQuery(person.hin)).data;
  const appointments = useQuery({
    ...appointmentsQuery(),
    enabled: person.powers.includes("view"),
  });
  const first = person.firstName;
  const can = (power: Power) => person.powers.includes(power);
  const notShared = `${first} hasn’t shared this with you`;
  const result = profile?.latestResult;

  const records: RecordKind[] = [
    {
      label: "Test results",
      icon: labResultIconUrl,
      detail: can("view")
        ? result
          ? `${result.name} · ${formatDayMonth(new Date(result.at))}`
          : null
        : notShared,
      locked: !can("view"),
      to: "/patient/health/results",
    },
    {
      label: "Medications",
      icon: medicationIconUrl,
      detail: can("view")
        ? profile?.currentMedications
          ? `${profile.currentMedications} current`
          : null
        : notShared,
      locked: !can("view"),
      to: "/patient/health/medications",
    },
    {
      label: "Bills",
      icon: billsIconUrl,
      detail: can("pay") ? null : notShared,
      locked: !can("pay"),
      to: "/patient/bills",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title={`${first}’s record`}
        subtitle={`You’re ${possessive(person.gender)} proxy`}
      />
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="flex flex-col gap-2">
          <SectionLabel>Upcoming appointment</SectionLabel>
          {can("view") ? (
            <UpcomingAppointmentCard
              appointment={
                appointments.data
                  ? nextAppointment(appointments.data)
                  : appointments.isError
                    ? null
                    : undefined
              }
              canBook={can("book")}
            />
          ) : (
            <p className="rounded-xl border bg-card px-4 py-6 text-center type-body-sm-regular text-fg-caption">
              {notShared}
            </p>
          )}
        </div>
        <section aria-label={`What ${first} lets you do`} className="flex flex-col gap-2">
          <SectionLabel>What {first} lets you do</SectionLabel>
          <div className="flex flex-col gap-3 rounded-xl border bg-card p-4">
            <ProxyPowerChips powers={person.powers} />
            <p className="type-caption text-fg-caption">
              {first} chooses what you can do. Ask {pronoun(person.gender)} to change this from{" "}
              {possessive(person.gender)} Family & proxy settings.
            </p>
          </div>
        </section>
      </div>
      <section aria-label={`${first}’s record`} className="flex flex-col gap-3">
        <SectionLabel>{first}’s record</SectionLabel>
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {records.map((record) => (
            <li key={record.label}>
              <RecordTile record={record} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
