import { useListState } from "@/lib/list-memory";
import { ClockCounterClockwiseIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { myFacilitiesQuery, timelineQuery } from "@/features/patient/api/records";
import { FacilityFilter } from "@/features/patient/components/facility-filter";
import { PageHeading } from "@/features/patient/components/page-heading";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { TimelineGroup } from "@/features/patient/components/timeline-group";
import { VisitFilterButton } from "@/features/patient/components/visit-filter-button";
import { VitalChips } from "@/features/patient/components/vital-chips";
import {
  groupByMonth,
  type TimelineFilter,
  timelineEntries,
  timelineFilters,
} from "@/features/patient/lib/timeline";

/**
 * Everything on the patient's record by month, newest first: records they may read, check-ins
 * and admissions at every hospital (`GET /api/records/timeline/mine`), by kind and facility.
 */
export function TimelinePage() {
  const [filter, setFilter] = useListState<TimelineFilter>("patient.timeline-page.filter", "all");
  const [facility, setFacility] = useListState<string | null>(
    "patient.timeline-page.facility",
    null,
  );
  const [filtering, setFiltering] = useState(false);
  const facilities = useQuery(myFacilitiesQuery()).data ?? [];
  const facilityId = facilities.find((entry) => entry.name === facility)?.id ?? null;
  const timeline = useQuery(timelineQuery(filter === "all" ? null : filter, facilityId));
  const groups = groupByMonth(timelineEntries(timeline.data ?? []));

  return (
    <div className="flex flex-col gap-4">
      <PageHeading title="Timeline" back={{ to: "/patient/health", label: "Back to Health" }} />
      <div className="flex items-start justify-between gap-3">
        <VitalChips
          label="Kind of record"
          value={filter}
          options={timelineFilters}
          onChange={setFilter}
        />
        <VisitFilterButton open={filtering} onToggle={() => setFiltering((open) => !open)} />
      </div>
      {filtering && (
        <FacilityFilter
          facilities={facilities.map((entry) => entry.name)}
          value={facility}
          onChange={setFacility}
        />
      )}
      {!timeline.data && !timeline.isError ? (
        <ListSkeleton />
      ) : groups.length === 0 ? (
        <PatientEmpty
          icon={<ClockCounterClockwiseIcon />}
          title={timeline.isError ? "Couldn’t load your timeline" : "Nothing to show yet"}
          description={
            timeline.isError
              ? "Check your connection and try again."
              : filter !== "all" || facility
                ? "Nothing of this kind yet. Try another filter."
                : "Your health activities and updates will appear here over time."
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          {groups.map((group) => (
            <TimelineGroup key={group.label} label={group.label} entries={group.entries} />
          ))}
        </div>
      )}
    </div>
  );
}
