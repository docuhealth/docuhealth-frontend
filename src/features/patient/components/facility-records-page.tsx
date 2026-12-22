import { useListState } from "@/lib/list-memory";
import { HospitalIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { CardSkeleton, ListSkeleton } from "@/components/dashboard/skeletons";
import { SearchField } from "@/components/dashboard/search-field";
import { FacilityHeaderCard } from "@/features/patient/components/facility-header-card";
import { FacilityKindIcon } from "@/features/patient/components/facility-kind-icon";
import { FacilityRecordRow } from "@/features/patient/components/facility-record-row";
import { PageHeading } from "@/features/patient/components/page-heading";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { RecordList, SectionLabel } from "@/features/patient/components/patient-ui";
import {
  type FacilityRecordKind,
  facilityRecordKinds,
  groupRecords,
  latestLabel,
  recordSummary,
  searchRecords,
} from "@/features/patient/lib/facilities";
import { useFacility } from "@/features/patient/lib/use-facilities";
import { plural } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * One kind of record at a facility (lab results, prescriptions, imaging, or notes & reports):
 * the facility with how many and the latest, a search box, then this month's and older ones.
 */
export function FacilityRecordsPage({
  facilityId,
  kind,
}: {
  facilityId: string;
  kind: FacilityRecordKind;
}) {
  const { loading, facility, records } = useFacility(facilityId);
  const [query, setQuery] = useListState("patient.facility-records-page.query", "");
  const names = facilityRecordKinds[kind];
  const all = records?.[kind] ?? [];
  const { count, latest } = recordSummary(all);
  const groups = groupRecords(searchRecords(all, query), names.older);

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title={names.title}
        back={{
          to: "/patient/health/facilities/$facilityId",
          params: { facilityId },
          label: facility ? `${facility.name} · Back to facility` : "Back to facility",
        }}
      />
      {loading ? (
        <>
          <CardSkeleton lines={2} />
          <ListSkeleton />
        </>
      ) : !facility ? (
        <PatientEmpty
          icon={<HospitalIcon />}
          title="Facility not found"
          description="It may no longer hold any of your records."
        />
      ) : (
        <>
          <FacilityHeaderCard
            facility={facility}
            line={[plural(count, names.one, names.many), latestLabel(latest)]
              .filter(Boolean)
              .join(" · ")}
          />
          {count === 0 ? (
            <PatientEmpty
              icon={<FacilityKindIcon kind={kind} />}
              title={`No ${names.many} here yet`}
              description={`${names.title} from ${facility.name} will appear here once they’re added to your record.`}
            />
          ) : (
            <>
              <SearchField
                label={names.search}
                placeholder={names.search}
                value={query}
                onChange={setQuery}
                size="lg"
                className="sm:max-w-md"
              />
              {groups.length === 0 ? (
                <PatientEmpty
                  icon={<MagnifyingGlassIcon />}
                  title="No matches"
                  description={`No ${names.many} here match “${query.trim()}”.`}
                />
              ) : (
                <div
                  className={cn(
                    "grid grid-cols-1 items-start gap-6",
                    names.columns && groups.length > 1 && "lg:grid-cols-2",
                  )}
                >
                  {groups.map((group) => (
                    <section key={group.label} className="flex flex-col gap-2">
                      <SectionLabel>{group.label}</SectionLabel>
                      <RecordList label={group.label}>
                        {group.records.map((record) => (
                          <FacilityRecordRow key={record.id} kind={kind} record={record} />
                        ))}
                      </RecordList>
                    </section>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
