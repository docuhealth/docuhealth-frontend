import { BookOpenIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { conditionQuery } from "@/features/patient/api/health-records";
import { ConditionStatusTag } from "@/features/patient/components/condition-status-tag";
import { PageHeading } from "@/features/patient/components/page-heading";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { DetailRows, ReportChange, SectionLabel } from "@/features/patient/components/patient-ui";
import { UnverifiedTag } from "@/features/patient/components/unverified-tag";
import {
  conditionSeverity,
  conditionSource,
  conditionStatusLabel,
} from "@/features/patient/lib/conditions";
import { dated } from "@/features/patient/lib/dated";

/**
 * One condition: its status, how severe and where, when it started (and ended), where it was
 * recorded, whether a doctor confirmed it, and its notes.
 */
export function ConditionDetails({ conditionId }: { conditionId: string }) {
  const { data: condition, isError } = useQuery(conditionQuery(conditionId));

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="View details"
        back={{ to: "/patient/health/conditions", label: "Back to Conditions" }}
      />
      {!condition && !isError ? (
        <ListSkeleton />
      ) : !condition ? (
        <PatientEmpty
          icon={<BookOpenIcon />}
          title="Condition not found"
          description="It may have been removed from your record."
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card px-4 py-3">
            <h2 className="type-body-sm-tight-semibold text-fg-heading">{condition.name}</h2>
            <ConditionStatusTag condition={condition} />
            {!condition.verified && !condition.refuted && <UnverifiedTag />}
          </div>
          {/* TODO(api): no plain-language explanation of a condition yet. */}
          <div className="flex flex-col gap-1 rounded-xl bg-info-100 px-4 py-3">
            <p className="type-body-sm-tight-semibold text-info-600">What this means</p>
            <p className="type-caption text-fg-body">
              Ask your doctor to explain this diagnosis and what it means for you at your next
              visit.
            </p>
          </div>
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            <div className="flex flex-col gap-2">
              <SectionLabel>Details</SectionLabel>
              <DetailRows
                rows={[
                  ["Status", conditionStatusLabel(condition)],
                  ["Severity", conditionSeverity(condition.severity)],
                  ["Where in the body", condition.bodySite],
                  ["Started", condition.onset && dated(condition.onset)],
                  ...(condition.ended
                    ? ([["Ended", dated(condition.ended)]] as [string, string][])
                    : []),
                  ["Recorded", dated(condition.at)],
                  ["Recorded at", conditionSource(condition)],
                  [
                    "Confirmed by a doctor",
                    condition.verified
                      ? condition.verifiedAt
                        ? dated(condition.verifiedAt)
                        : "Yes"
                      : condition.refuted
                        ? "Ruled out"
                        : "Not yet",
                  ],
                ]}
              />
            </div>
            {condition.note && (
              <div className="flex flex-col gap-2">
                <SectionLabel>Notes</SectionLabel>
                <p className="rounded-xl border bg-card px-4 py-3 type-body-sm-regular text-fg-heading">
                  {condition.note}
                </p>
              </div>
            )}
          </div>
        </>
      )}
      <ReportChange />
    </div>
  );
}
