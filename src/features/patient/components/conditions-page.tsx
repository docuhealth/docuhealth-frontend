import { useListState } from "@/lib/list-memory";
import { BookOpenIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import conditionIconUrl from "@/assets/svgs/condition-detail-icon.svg";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { conditionsQuery } from "@/features/patient/api/health-records";
import { ConditionStatusTag } from "@/features/patient/components/condition-status-tag";
import { PageHeading } from "@/features/patient/components/page-heading";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import {
  RecordList,
  RecordRow,
  ReportChange,
  Segments,
} from "@/features/patient/components/patient-ui";
import { UnverifiedTag } from "@/features/patient/components/unverified-tag";
import { conditionLine, conditionSource } from "@/features/patient/lib/conditions";

/**
 * The patient's conditions: active (including one that came back) and past (resolved, in
 * remission, or ruled out by a doctor). One not yet confirmed by a doctor is "Unverified".
 */
export function ConditionsPage() {
  const active = useQuery(conditionsQuery("active"));
  const past = useQuery(conditionsQuery("past"));
  const [tab, setTab] = useListState<"active" | "past">("patient.conditions-page.tab", "active");
  const shownQuery = tab === "active" ? active : past;
  const shown = shownQuery.data ?? [];
  const counted = active.data && past.data;

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Conditions"
        subtitle={counted ? `${active.data.length} active · ${past.data.length} past` : null}
        back={{ to: "/patient/health", label: "Back to Health" }}
      />
      <Segments
        label="Conditions"
        value={tab}
        onChange={setTab}
        options={[
          { value: "active", label: `Active (${active.data?.length ?? 0})` },
          { value: "past", label: `Past (${past.data?.length ?? 0})` },
        ]}
      />
      {!shownQuery.data && !shownQuery.isError ? (
        <ListSkeleton />
      ) : shown.length === 0 ? (
        <PatientEmpty
          icon={<BookOpenIcon />}
          title="No conditions recorded"
          description="When a doctor records a diagnosis at a connected facility, you’ll see it here with the date and where it was recorded."
        />
      ) : (
        <RecordList label="Conditions">
          {shown.map((condition) => (
            <RecordRow
              key={condition.id}
              icon={<img src={conditionIconUrl} alt="" className="size-5" />}
              title={condition.name}
              detail={conditionLine(condition)}
              meta={conditionSource(condition) ?? undefined}
              status={
                <span className="flex flex-wrap justify-end gap-1">
                  {!condition.verified && !condition.refuted && <UnverifiedTag />}
                  <ConditionStatusTag condition={condition} />
                </span>
              }
              to="/patient/health/conditions/$conditionId"
              params={{ conditionId: condition.id }}
            />
          ))}
        </RecordList>
      )}
      <ReportChange />
    </div>
  );
}
