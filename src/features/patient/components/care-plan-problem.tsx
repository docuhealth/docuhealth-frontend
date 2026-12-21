import { HandHeartIcon, TargetIcon } from "@phosphor-icons/react";
import type { CarePlanProblem as Problem } from "@/features/patient/api/health-records";
import { RecordList, RecordRow, SectionLabel } from "@/features/patient/components/patient-ui";
import { Tag } from "@/features/patient/components/tag";
import { goalLine, goalStatus, interventionStatus } from "@/features/patient/lib/care-plans";

/**
 * One problem a care plan works on: its goals (with how the nurse last judged them) and what's
 * being done about it. TODO(api): the reasons, notes and evaluation text aren't shown to patients.
 */
export function CarePlanProblem({ problem }: { problem: Problem }) {
  return (
    <section aria-label={problem.description} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <SectionLabel>{problem.description}</SectionLabel>
        {problem.status !== "active" && (
          <Tag tone={problem.status === "resolved" ? "success" : "neutral"}>
            {problem.status === "resolved" ? "Resolved" : "Inactive"}
          </Tag>
        )}
      </div>
      <RecordList label={`${problem.description}: goals and care`}>
        {problem.goals.map((goal) => {
          const status = goalStatus(goal);
          return (
            <RecordRow
              key={goal.id}
              icon={<TargetIcon />}
              title={goal.description}
              detail={goalLine(goal)}
              status={<Tag tone={status.tone}>{status.label}</Tag>}
            />
          );
        })}
        {problem.interventions.map((intervention) => (
          <RecordRow
            key={intervention.id}
            icon={<HandHeartIcon />}
            title={intervention.description}
            detail={intervention.frequency}
            status={<Tag tone="neutral">{interventionStatus(intervention)}</Tag>}
          />
        ))}
      </RecordList>
    </section>
  );
}
