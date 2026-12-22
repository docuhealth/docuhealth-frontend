import { useListState } from "@/lib/list-memory";
import { PillIcon } from "@phosphor-icons/react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { medicationDetailsQuery } from "@/features/patient/api/pending";
import { drugsQuery } from "@/features/patient/api/queries";
import type { DrugRecord } from "@/features/patient/api/schemas";
import { MedicationCard } from "@/features/patient/components/medication-card";
import { ANY_HOSPITAL, MedicationFilters } from "@/features/patient/components/medication-filters";
import {
  MedicationDialog,
  type MedicationView,
} from "@/features/patient/components/medication-dialog";
import { PageHeading } from "@/features/patient/components/page-heading";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { Segments } from "@/features/patient/components/patient-ui";
import { detailFor, splitMedications } from "@/features/patient/lib/medications";
import { useOwnQuery } from "@/features/patient/lib/use-own-query";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

/** The patient's medicines: current (ongoing) and past, each with dispensing and prescription. */
export function MedicationsPage() {
  const [search, setSearch] = useListState("patient.medications-page.search", "");
  const [hospital, setHospital] = useListState("patient.medications-page.hospital", ANY_HOSPITAL);
  const term = useDebouncedValue(search.trim());
  const filtered = !!term || hospital !== ANY_HOSPITAL;
  // Every medicine, for the counts and the hospitals to filter by; then the filtered list.
  const { data: all, isError: allFailed } = useQuery(drugsQuery());
  const { data: found, isError: findFailed } = useQuery({
    ...drugsQuery({ search: term, facility: hospital === ANY_HOSPITAL ? undefined : hospital }),
    enabled: filtered,
    placeholderData: keepPreviousData,
  });
  const data = filtered ? found : all;
  const isError = filtered ? findFailed : allFailed;
  const hospitals = Object.fromEntries(
    (all ?? []).flatMap((drug) =>
      drug.facilityId && drug.facility ? [[drug.facilityId, drug.facility]] : [],
    ),
  );
  // TODO(api): who dispensed it, refills, payment and instructions (pending).
  // Pending details: the signed-in patient's own, none for anyone else.
  const { data: details = [] } = useOwnQuery(medicationDetailsQuery(), []);
  const [tab, setTab] = useListState<"current" | "past">("patient.medications-page.tab", "current");
  const [open, setOpen] = useState<{ drug: DrugRecord; view: MedicationView } | null>(null);
  const { current, past } = splitMedications(data ?? []);
  const shown = tab === "current" ? current : past;

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Medications"
        back={{ to: "/patient/health", label: "Back to Health" }}
        subtitle={
          !data
            ? null
            : data.length
              ? filtered
                ? `${data.length} found`
                : `${current.length} current · ${past.length} past`
              : "No medications yet"
        }
      />
      {all && all.length > 0 && (
        <MedicationFilters
          search={search}
          onSearch={setSearch}
          hospital={hospital}
          onHospital={setHospital}
          hospitals={hospitals}
        />
      )}
      {data && data.length > 0 && (
        <Segments
          label="Medications"
          value={tab}
          onChange={setTab}
          options={[
            { value: "current", label: `Current (${current.length})` },
            { value: "past", label: `Past (${past.length})` },
          ]}
        />
      )}
      {!data && !isError ? (
        <ListSkeleton />
      ) : shown.length === 0 ? (
        <PatientEmpty
          icon={<PillIcon />}
          title={
            filtered && !data?.length
              ? "No medications match"
              : data?.length
                ? `No ${tab} medications`
                : "No medications yet"
          }
          description={
            filtered && !data?.length
              ? "Try another name or hospital."
              : "Your prescribed medications will appear here once they’re added to your record."
          }
        />
      ) : (
        <ul aria-label="Medications" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {shown.map((drug) => (
            <MedicationCard key={drug.id} drug={drug} onOpen={(view) => setOpen({ drug, view })} />
          ))}
        </ul>
      )}
      <MedicationDialog
        open={open && { ...open, detail: detailFor(details, open.drug) }}
        onClose={() => setOpen(null)}
      />
    </div>
  );
}
