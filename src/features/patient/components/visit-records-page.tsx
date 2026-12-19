import { FileTextIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { type VisitKind, visitRecordsQuery } from "@/features/patient/api/records";
import { PageHeading } from "@/features/patient/components/page-heading";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { TimelineRow } from "@/features/patient/components/timeline-row";
import { recordEntry } from "@/features/patient/lib/timeline";
import { getErrorMessage } from "@/lib/api";
import { formatDay } from "@/lib/format";

/**
 * What came of one check-in or hospital stay, oldest first: the vital signs, notes, medicines and
 * accepted results from it (`GET /api/records/check-ins|admissions/mine/<sqid>/records`). Each
 * opens on its own where it can.
 */
export function VisitRecordsPage({ kind, id }: { kind: VisitKind; id: string }) {
  const { data, error } = useQuery(visitRecordsQuery(kind, id));
  const entries = (data ?? []).flatMap((row) => {
    const entry = recordEntry(row);
    return entry ? [entry] : [];
  });
  const first = data?.[0];
  const title = kind === "admission" ? "Hospital stay" : "Visit";
  const subtitle = first
    ? [formatDay(new Date(first.at)), first.facility?.name].filter(Boolean).join(" · ")
    : null;

  let body;
  if (error) {
    const status = isAxiosError(error) ? error.response?.status : undefined;
    const notFound = status === 404 || status === 403;
    body = (
      <PatientEmpty
        icon={<FileTextIcon />}
        title={notFound ? "You can’t open this visit" : "We couldn’t load this visit"}
        description={
          notFound
            ? "It may belong to someone who no longer shares their record with you."
            : getErrorMessage(error)
        }
      />
    );
  } else if (!data) {
    body = <ListSkeleton />;
  } else if (!entries.length) {
    body = (
      <PatientEmpty
        icon={<FileTextIcon />}
        title="Nothing shared yet"
        description="Notes, medicines and results from this visit show here once they’re ready."
      />
    );
  } else {
    body = (
      <ul
        aria-label="Records from this visit"
        className="flex flex-col divide-y rounded-xl border bg-card"
      >
        {entries.map((entry, index) => (
          <TimelineRow key={entry.id} entry={entry} joined={index < entries.length - 1} />
        ))}
      </ul>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeading
        title={title}
        subtitle={subtitle}
        back={{ to: "/patient/health/visits", label: "Back to Visits" }}
      />
      {body}
    </div>
  );
}
