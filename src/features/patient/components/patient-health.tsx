import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import allergiesRecordIconUrl from "@/assets/svgs/allergies-record.svg";
import carePlansIconUrl from "@/assets/svgs/careplans.svg";
import diagnosisIconUrl from "@/assets/svgs/diagnosis.svg";
import documentsIconUrl from "@/assets/svgs/documents.svg";
import healthcareIconUrl from "@/assets/svgs/healthcare.svg";
import immunizationIconUrl from "@/assets/svgs/immunization.svg";
import labResultIconUrl from "@/assets/svgs/lab-result.svg";
import medicationIconUrl from "@/assets/svgs/medication-pill.svg";
import radiologyIconUrl from "@/assets/svgs/radiology.svg";
import visitsIconUrl from "@/assets/svgs/visits.svg";
import vitalSignsIconUrl from "@/assets/svgs/vital-signs.svg";
import { Button } from "@/components/ui/button";
import { carePlansQuery, healthSummaryQuery } from "@/features/patient/api/health-records";
import { immunizationsQuery } from "@/features/patient/api/pending-immunizations";
import { appointmentsQuery, drugsQuery, visitMetricsQuery } from "@/features/patient/api/queries";
import { HealthSummary } from "@/features/patient/components/health-summary";
import { HealthToolbar } from "@/features/patient/components/health-toolbar";
import { HealthTopCard } from "@/features/patient/components/health-top-card";
import { PageHeading } from "@/features/patient/components/page-heading";
import { type RecordKind, RecordTile } from "@/features/patient/components/record-tile";
import { attentionItems } from "@/features/patient/lib/attention";
import { dated } from "@/features/patient/lib/dated";
import { splitVaccines } from "@/features/patient/lib/immunizations";
import { splitPlans } from "@/features/patient/lib/care-plans";
import { facilitiesOf, latestVitals } from "@/features/patient/lib/records";
import { canManage } from "@/features/patient/lib/profiles";
import { useConditionCounts } from "@/features/patient/lib/use-condition-counts";
import { useDocuments } from "@/features/patient/lib/use-documents";
import { usePatient } from "@/features/patient/lib/use-patient";
import { useViewedPerson } from "@/features/patient/lib/use-viewed-person";
import { useVisits } from "@/features/patient/lib/use-visits";
import { plural } from "@/lib/format";
import { useScans } from "@/features/patient/lib/use-scans";
import { useTestResults } from "@/features/patient/lib/use-test-results";
import { useOwnQuery } from "@/features/patient/lib/use-own-query";

/** The patient's health: documents, facilities, a summary, and every kind of record. */
export function PatientHealth() {
  const { hin } = usePatient();
  const visits = useVisits().data;
  const appointments = useQuery(appointmentsQuery()).data;
  const drugs = useQuery(drugsQuery()).data;
  const metrics = useQuery(visitMetricsQuery()).data;
  const summary = useQuery(healthSummaryQuery()).data;
  const manage = canManage(useViewedPerson());
  const conditionCounts = useConditionCounts();
  const { uploadCount } = useDocuments();
  const carePlans = useQuery(carePlansQuery()).data ?? [];
  const activePlans = splitPlans(carePlans).active;
  // TODO(api): immunizations are pending records (api/pending-immunizations.ts): demo data on the
  // mock server, the signed-in patient's own only, empty elsewhere.
  const vaccines = useOwnQuery(immunizationsQuery(), []).data ?? [];
  const dueVaccines = splitVaccines(vaccines).due.length;
  // Active allergies a doctor hasn't ruled out (the summary leaves those out).
  const allergies = summary?.allergies ?? [];
  const [search, setSearch] = useState("");

  const facilities = facilitiesOf(visits ?? [], appointments ?? []);
  // The same lists the Test results and Scan results pages show.
  const labCount = useTestResults().tests?.length ?? 0;
  const newResults = visits
    ? (attentionItems(visits, []).find((item) => item.key === "results")?.newCount ?? 0)
    : 0;
  const scanCount = useScans().scans?.length ?? 0;
  const lastVitals = visits ? latestVitals(visits, (vitals) => vitals.at).latest : null;
  const current = drugs?.filter((drug) => drug.status === "ongoing").length ?? 0;
  const past = (drugs?.length ?? 0) - current;

  const records: RecordKind[] = [
    {
      label: "Test results",
      icon: labResultIconUrl,
      detail: labCount ? plural(labCount, "result") : null,
      badge: newResults ? { label: `${newResults} new`, tone: "success" } : null,
      to: "/patient/health/results",
    },
    {
      label: "Scan results",
      icon: radiologyIconUrl,
      detail: scanCount ? plural(scanCount, "report") : null,
      to: "/patient/health/scans",
    },
    {
      label: "Vital signs",
      icon: vitalSignsIconUrl,
      detail: lastVitals ? `Last: ${dated(lastVitals.at)}` : null,
      to: "/patient/health/vitals",
    },
    {
      label: "Medications",
      icon: medicationIconUrl,
      detail: drugs?.length ? `${current} current · ${past} past` : null,
      to: "/patient/health/medications",
    },
    {
      label: "Immunizations",
      icon: immunizationIconUrl,
      detail: vaccines.length ? `${vaccines.length} recorded` : null,
      badge: dueVaccines ? { label: `${dueVaccines} due`, tone: "warning" } : null,
      to: "/patient/health/immunizations",
    },
    {
      label: "Diagnoses & conditions",
      icon: diagnosisIconUrl,
      detail:
        conditionCounts && conditionCounts.active + conditionCounts.past
          ? `${conditionCounts.active} active · ${conditionCounts.past} past`
          : null,
      to: "/patient/health/conditions",
    },
    {
      label: "Allergies",
      icon: allergiesRecordIconUrl,
      detail: summary?.activeAllergies ? `${summary.activeAllergies} recorded` : null,
      to: "/patient/health/allergies",
    },
    {
      label: "Care plans",
      icon: carePlansIconUrl,
      detail:
        activePlans.length === 1
          ? activePlans[0]!.name
          : carePlans.length
            ? `${activePlans.length} active · ${carePlans.length - activePlans.length} ended`
            : null,
      to: "/patient/health/care-plans",
    },
    {
      label: "Visits",
      icon: visitsIconUrl,
      // Every check-in and kept appointment, at any facility; else the visit summaries.
      detail: metrics?.totalVisits
        ? [
            plural(metrics.totalVisits, "visit"),
            metrics.lastVisit ? `last ${dated(metrics.lastVisit)}` : null,
          ]
            .filter(Boolean)
            .join(" · ")
        : visits?.length
          ? plural(visits.length, "visit")
          : null,
      to: "/patient/health/visits",
    },
  ];
  const term = search.trim().toLowerCase();
  const shown = term
    ? records.filter((record) => record.label.toLowerCase().includes(term))
    : records;

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Health" subtitle={hin ? `HIN · ${hin}` : null} />
      <HealthToolbar search={search} onSearch={setSearch} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <HealthTopCard
          icon={<img src={documentsIconUrl} alt="" className="size-5.5" />}
          iconClass="bg-info-100"
          title="Documents"
          detail={
            uploadCount
              ? `${plural(uploadCount, "file")} · reports, prescriptions and scans`
              : "No files yet · upload reports, prescriptions or scans"
          }
          action={
            // Uploading needs the "manage" power when acting for someone.
            <Button variant="outline" className="h-10 px-5" asChild>
              {manage ? (
                <Link to="/patient/health/documents" search={{ upload: true }}>
                  Upload
                </Link>
              ) : (
                <Link to="/patient/health/documents">View</Link>
              )}
            </Button>
          }
        />
        <HealthTopCard
          icon={<img src={healthcareIconUrl} alt="" className="size-5.5" />}
          iconClass="bg-success-100"
          title="Healthcare facilities"
          detail={
            facilities.length
              ? `${facilities.length} connected · ${facilities.slice(0, 3).join(", ")}`
              : "No facilities connected yet"
          }
          action={
            <Button variant="outline" className="h-10 px-5" asChild>
              <Link to="/patient/health/facilities">View all</Link>
            </Button>
          }
        />
      </div>

      <HealthSummary
        bloodGroup={summary?.bloodGroup ?? null}
        genotype={summary?.genotype ?? null}
        activeConditions={summary?.activeConditions ?? conditionCounts?.active ?? null}
        allergies={
          allergies.length
            ? allergies.length === 1
              ? allergies[0]!.name
              : `${allergies[0]!.name}, +${(summary?.activeAllergies ?? allergies.length) - 1} more`
            : null
        }
      />

      <section aria-labelledby="records-heading" className="flex flex-col gap-3">
        <h2 id="records-heading" className="type-title-sm text-fg-heading">
          Your Records
        </h2>
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((record) => (
            <li key={record.label}>
              <RecordTile record={record} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
