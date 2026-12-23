import { useQuery } from "@tanstack/react-query";
import { heldProxiesQuery } from "@/features/patient/api/family";
import { healthProfileQuery, labResultsQuery } from "@/features/patient/api/pending";
import { useOutstandingTotal } from "@/features/patient/api/pending-bills";
import { appointmentsQuery, drugsQuery, visitsQuery } from "@/features/patient/api/queries";
import { ClaimAccountDialog } from "@/features/patient/components/claim-account-dialog";
import { HealthSnapshot } from "@/features/patient/components/health-snapshot";
import { NeedsAttention } from "@/features/patient/components/needs-attention";
import { PageHeading } from "@/features/patient/components/page-heading";
import { PushPromptCard } from "@/features/patient/components/push-prompt-card";
import { UpcomingAppointmentCard } from "@/features/patient/components/upcoming-appointment-card";
import { VerifyContactBanner } from "@/features/patient/components/verify-contact-banner";
import { attentionItems, proxyRequestItems } from "@/features/patient/lib/attention";
import { nextAppointment } from "@/features/patient/lib/records";
import { useLifeStage } from "@/features/patient/lib/use-life-stage";
import { usePatient } from "@/features/patient/lib/use-patient";

/** The patient's home: their next appointment, what needs attention, and a health snapshot. */
export function PatientHome() {
  const { firstName, hin } = usePatient();
  const visits = useQuery(visitsQuery());
  const appointments = useQuery(appointmentsQuery());
  const drugs = useQuery(drugsQuery());
  const held = useQuery(heldProxiesQuery());
  const teen = useLifeStage()?.stage === "teen";
  // TODO(api): lab values, bills and glucose are pending records (api/pending.ts).
  const profile = useQuery(healthProfileQuery()).data;
  // TODO(api): what the patient owes comes from the pending bills (api/pending-bills.ts).
  const outstanding = useOutstandingTotal();
  const labResults = useQuery(labResultsQuery()).data ?? [];

  // A list that failed to load counts as empty, so the rest of the page still shows.
  const visitList = visits.data ?? (visits.isError ? [] : undefined);
  const drugList = drugs.data ?? (drugs.isError ? [] : undefined);
  const heldList = held.data ?? (held.isError ? [] : undefined);
  const appointmentList = appointments.data ?? (appointments.isError ? [] : undefined);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_22rem]">
      <PageHeading title={`Welcome, ${firstName}`} subtitle={hin ? `HIN · ${hin}` : null} />
      <div className="flex min-w-0 flex-col gap-6">
        <ClaimAccountDialog />
        <VerifyContactBanner />
        <PushPromptCard />
        <UpcomingAppointmentCard
          appointment={appointmentList ? nextAppointment(appointmentList) : undefined}
        />
        <NeedsAttention
          items={
            visitList && drugList && heldList
              ? [...proxyRequestItems(heldList), ...attentionItems(visitList, drugList)]
              : undefined
          }
          labResults={labResults}
          // A teen has no bills page: their guardian pays.
          outstandingBill={teen ? null : outstanding || null}
        />
      </div>
      <HealthSnapshot visits={visitList} glucose={profile?.glucose ?? null} />
    </div>
  );
}
