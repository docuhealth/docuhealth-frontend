import { ShareNetworkIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { Button } from "@/components/ui/button";
import { carePlanQuery } from "@/features/patient/api/health-records";
import { CarePlanEmpty } from "@/features/patient/components/care-plan-empty";
import { CarePlanProblem } from "@/features/patient/components/care-plan-problem";
import { CarePlanStatusTag } from "@/features/patient/components/care-plan-status-tag";
import { PageHeading } from "@/features/patient/components/page-heading";
import { DetailRows } from "@/features/patient/components/patient-ui";
import { planLine, planStatusLabel } from "@/features/patient/lib/care-plans";
import { dated } from "@/features/patient/lib/dated";
import { notYet } from "@/features/patient/lib/not-yet";

/** One care plan: each problem it works on, with its goals and care, and when it ran. */
export function CarePlanDetails({ planId }: { planId: string }) {
  const { data: plan, isError } = useQuery(carePlanQuery(planId));

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="View details"
        back={{ to: "/patient/health/care-plans", label: "Back to Care plans" }}
      />
      {!plan && !isError ? (
        <ListSkeleton />
      ) : !plan ? (
        <CarePlanEmpty
          title="Care plan not found"
          description="It may have been removed from your record."
        />
      ) : (
        <>
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="type-title-sm text-fg-heading">{plan.name}</h2>
                <CarePlanStatusTag plan={plan} />
              </div>
              <p className="type-caption text-fg-caption">{planLine(plan)}</p>
            </div>
            {/* TODO(api): no way to share a care plan yet. */}
            <Button
              variant="outline"
              size="icon-lg"
              aria-label="Share care plan"
              className="shrink-0 bg-card"
              onClick={notYet("Sharing a care plan")}
            >
              <ShareNetworkIcon />
            </Button>
          </div>
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            <div className="flex flex-col gap-6">
              {plan.problems.length ? (
                plan.problems.map((problem) => (
                  <CarePlanProblem key={problem.id} problem={problem} />
                ))
              ) : (
                <p className="rounded-xl border bg-card px-4 py-3 type-body-sm-regular text-fg-caption">
                  Nothing has been added to this plan yet.
                </p>
              )}
            </div>
            <DetailRows
              rows={[
                ["Status", planStatusLabel(plan)],
                ["Started", dated(plan.startedAt)],
                ["Ended", plan.endedAt && dated(plan.endedAt)],
                ["Facility", plan.facility],
              ]}
            />
          </div>
        </>
      )}
    </div>
  );
}
