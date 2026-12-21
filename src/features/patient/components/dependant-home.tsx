import { useQuery } from "@tanstack/react-query";
import allergiesIconUrl from "@/assets/svgs/allergies-record.svg";
import appointmentIconUrl from "@/assets/svgs/appointment.svg";
import diagnosisIconUrl from "@/assets/svgs/diagnosis.svg";
import immunizationIconUrl from "@/assets/svgs/immunization.svg";
import labResultIconUrl from "@/assets/svgs/lab-result.svg";
import medicationIconUrl from "@/assets/svgs/medication-pill.svg";
import trendsIconUrl from "@/assets/svgs/trends.svg";
import visitsIconUrl from "@/assets/svgs/visits.svg";
import vitalSignsIconUrl from "@/assets/svgs/vital-signs.svg";
import { healthSummaryQuery } from "@/features/patient/api/health-records";
import { dependantExtrasQuery } from "@/features/patient/api/pending-family";
import { profileExtrasQuery } from "@/features/patient/api/pending-profiles";
import { appointmentsQuery } from "@/features/patient/api/queries";
import { DependantVaccineDue } from "@/features/patient/components/dependant-vaccine-due";
import { PageHeading } from "@/features/patient/components/page-heading";
import { SectionLabel } from "@/features/patient/components/patient-ui";
import { type RecordKind, RecordTile } from "@/features/patient/components/record-tile";
import { dated } from "@/features/patient/lib/dated";
import {
  growthLine,
  latestLabLine,
  nextAppointmentLine,
  type ViewedPerson,
} from "@/features/patient/lib/profiles";
import { latestVitals, nextAppointment } from "@/features/patient/lib/records";
import { useConditionCounts } from "@/features/patient/lib/use-condition-counts";
import { useVisits } from "@/features/patient/lib/use-visits";
import { plural } from "@/lib/format";

/**
 * A dependant's home, while the patient views their record: the vaccines they're due and a tile
 * per kind of record. Appointments, conditions, allergies, results, visits and vital signs are
 * read with `X-Acting-For`; the rest is TODO(api) pending data.
 */
export function DependantHome({ person }: { person: ViewedPerson }) {
  const visits = useVisits().data ?? [];
  const next = nextAppointment(useQuery(appointmentsQuery()).data ?? []);
  // TODO(api): due vaccines and growth (api/pending-family.ts), and immunizations and medicines
  // (api/pending-profiles.ts) are pending data.
  const family = useQuery(dependantExtrasQuery()).data ?? [];
  const extra = family.find((each) => each.hin === person.hin);
  const profile = useQuery(profileExtrasQuery(person.hin)).data;
  const first = person.firstName;

  const conditions = useConditionCounts();
  const summary = useQuery(healthSummaryQuery()).data;
  const lastVitals = latestVitals(visits, (vitals) => vitals.at).latest;
  const immunizations = profile?.immunizations;

  const records: RecordKind[] = [
    {
      label: "Appointments",
      icon: appointmentIconUrl,
      detail: next ? nextAppointmentLine(next) : null,
      to: "/patient/appointments",
    },
    {
      label: "Immunizations",
      icon: immunizationIconUrl,
      detail: immunizations
        ? `${immunizations.upToDate} of ${immunizations.total} up to date`
        : null,
      badge: immunizations?.due ? { label: `${immunizations.due} due`, tone: "warning" } : null,
      to: "/patient/health/immunizations",
    },
    {
      label: "Growth",
      icon: trendsIconUrl,
      detail: extra ? growthLine(extra.growth) : null,
      to: "/patient/health/growth",
    },
    {
      label: "Diagnoses & conditions",
      icon: diagnosisIconUrl,
      detail:
        conditions && conditions.active + conditions.past
          ? `${conditions.active} active · ${conditions.past} past`
          : null,
      to: "/patient/health/conditions",
    },
    {
      label: "Medications",
      icon: medicationIconUrl,
      detail: profile?.currentMedications ? `${profile.currentMedications} current` : null,
      to: "/patient/health/medications",
    },
    {
      label: "Test & scan results",
      icon: labResultIconUrl,
      detail: latestLabLine(visits),
      to: "/patient/health/results",
    },
    {
      label: "Visits",
      icon: visitsIconUrl,
      detail: visits.length ? plural(visits.length, "visit") : null,
      to: "/patient/health/visits",
    },
    {
      label: "Vital signs",
      icon: vitalSignsIconUrl,
      detail: lastVitals ? `Last: ${dated(lastVitals.at)}` : null,
      to: "/patient/health/vitals",
    },
    {
      label: "Allergies",
      icon: allergiesIconUrl,
      detail: summary?.activeAllergies ? `${summary.activeAllergies} recorded` : null,
      to: "/patient/health/allergies",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title={`${first}’s record`} subtitle="Managed by you" />
      {extra?.vaccinesDue.map((vaccine) => (
        <DependantVaccineDue
          key={vaccine.name}
          name={vaccine.name}
          dueBy={vaccine.dueBy}
          where={vaccine.where}
        />
      ))}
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
