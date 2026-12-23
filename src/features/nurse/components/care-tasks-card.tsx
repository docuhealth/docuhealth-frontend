import { CaretRightIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { StatusPill } from "@/components/dashboard/status-pill";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import {
  type TaskOccurrence,
  taskListQuery,
  timingLabels,
  timingTones,
} from "@/features/nurse/api/tasks";
import { useListState } from "@/lib/list-memory";
import { careTaskTypeLabel } from "@/lib/care-tasks";
import { formatDayAndTime } from "@/lib/format";

/** How many of the most pressing to list; the Tasks page has the rest. */
const SHOWN = 6;

/**
 * The care tasks waiting for a nurse, whatever their kind (medication, procedures, discharge
 * checklists, ...): overdue and due first, as the Tasks page has them. Each opens that page, where
 * it's claimed and recorded.
 */
export function CareTasksCard({ now }: { now: Date }) {
  const { data, isError } = useQuery(taskListQuery(null, "pending", 1));
  // Opens the Tasks page on To do, whichever tab it was last left on.
  const [, setTab] = useListState("nurse.task-queue.all.tab", "pending");
  const [, setPage] = useListState("nurse.task-queue.all.page", 1);
  const claimed = data?.counts.in_progress ?? 0;

  function openOn(tab: "pending" | "in_progress") {
    setTab(tab);
    setPage(1);
  }

  const empty = isError
    ? "We couldn’t load the care tasks. Try again in a moment."
    : data?.items.length === 0 && "No care tasks waiting.";

  return (
    <DashboardCard
      title={`Care tasks${data ? ` (${data.total})` : ""}`}
      action={
        <Button asChild variant="link" className="px-0 type-body-sm-medium">
          <Link to="/hospital/nurse/tasks" onClick={() => openOn("pending")}>
            See all tasks
          </Link>
        </Button>
      }
    >
      {claimed > 0 && (
        <Link
          to="/hospital/nurse/tasks"
          onClick={() => openOn("in_progress")}
          className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-brand-50 px-3 py-2 type-body-sm-medium text-fg-heading hover:underline"
        >
          {claimed === 1
            ? "1 task you claimed isn’t done"
            : `${claimed} tasks you claimed aren’t done`}
          <CaretRightIcon className="size-4 shrink-0" />
        </Link>
      )}
      {empty ? (
        <EmptyState compact description={empty} />
      ) : !data ? (
        <ListSkeleton className="py-4" />
      ) : (
        <ul aria-label="Care tasks" className="mt-3 border-t">
          {data.items.slice(0, SHOWN).map((task) => (
            <CareTaskRow key={task.id} task={task} now={now} onOpen={() => openOn("pending")} />
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

function CareTaskRow({
  task,
  now,
  onOpen,
}: {
  task: TaskOccurrence;
  now: Date;
  onOpen: () => void;
}) {
  const { day, time } = formatDayAndTime(new Date(task.scheduledFor), now);
  return (
    <li className="relative flex items-center gap-3 border-b py-3">
      <div className="flex min-w-0 flex-1 flex-col">
        <Link
          to="/hospital/nurse/tasks"
          onClick={onOpen}
          // The whole row opens the Tasks page.
          className="truncate type-body-sm-medium text-fg-heading after:absolute after:inset-0 hover:underline"
        >
          {careTaskTypeLabel(task.type)} · {task.patient.name}
        </Link>
        <span className="truncate type-caption text-fg-caption">
          {[task.summary ?? task.instructions, `${day}, ${time}`].filter(Boolean).join(" · ")}
        </span>
      </div>
      {task.timing && (
        <StatusPill tone={timingTones[task.timing]}>{timingLabels[task.timing]}</StatusPill>
      )}
      <CaretRightIcon className="size-4 shrink-0 text-fg-caption" />
    </li>
  );
}
