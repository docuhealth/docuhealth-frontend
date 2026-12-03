import { FileTextIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { StatusPill } from "@/components/dashboard/status-pill";
import { EmptyState } from "@/components/empty-state";
import { type PatientScan, patientScansQuery } from "@/features/doctor/api/results";
import { ReviewButtons } from "@/features/doctor/components/review-buttons";
import { formatDayAndTime } from "@/lib/format";

/** The doctor's review of a report, in words, and how it's colored. */
const reviewStatus: Record<string, { label: string; tone: "warning" | "success" | "error" }> = {
  pending: { label: "Ready for your review", tone: "warning" },
  approved: { label: "Reviewed", tone: "success" },
  rejected: { label: "Sent back", tone: "error" },
};

/**
 * The patient's scan reports at this hospital, newest first: who reported it and when, what they
 * found, and its images or PDF. One waiting for the doctor can be approved or sent back here.
 */
export function ScanResults({ hin, patientName }: { hin: string; patientName: string }) {
  const lastName = patientName.trim().split(/\s+/).at(-1) ?? "";
  const { data, isError } = useQuery(patientScansQuery(hin, lastName));
  // When the page opened, for "Today" and "Yesterday".
  const [now] = useState(() => new Date());

  const empty = isError
    ? "We couldn’t load the scan results. Try again in a moment."
    : data?.length === 0 && "No scan results for this patient yet.";

  return (
    <section aria-label="Radiology results" className="flex flex-col gap-4">
      {empty || !data ? (
        <div className="rounded-xl border bg-card px-4">
          {empty ? <EmptyState compact description={empty} /> : <ListSkeleton className="py-4" />}
        </div>
      ) : (
        data.map((scan) => <ScanCard key={scan.id} scan={scan} now={now} />)
      )}
    </section>
  );
}

function ScanCard({ scan, now }: { scan: PatientScan; now: Date }) {
  const status = reviewStatus[scan.status] ?? { label: scan.status, tone: "warning" as const };
  const reported = scan.reportedAt && formatDayAndTime(new Date(scan.reportedAt), now);
  return (
    <article className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h3 className="type-body-sm-medium text-fg-heading">{scan.scan}</h3>
          <p className="type-caption text-fg-caption">
            {[
              scan.reporter && `Reported by ${scan.reporter}`,
              reported && `${reported.day}, ${reported.time}`,
              scan.orderedBy && `Ordered by ${scan.orderedBy}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <StatusPill tone={status.tone}>{status.label}</StatusPill>
      </header>
      {scan.sections.length > 0 && (
        <dl className="flex flex-col divide-y rounded-lg border">
          {scan.sections.map(({ label, text }) => (
            <div key={label} className="grid gap-1 px-4 py-2.5 sm:grid-cols-[12rem_1fr] sm:gap-3">
              <dt className="type-body-sm-regular text-fg-caption">{label}</dt>
              <dd className="type-body-sm-regular break-words whitespace-pre-line text-fg-heading">
                {text}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {scan.files.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {scan.files.map((file) => (
            <li key={file.url}>
              <a
                href={file.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 type-body-sm-regular text-primary hover:bg-muted"
              >
                <FileTextIcon className="size-4" aria-hidden />
                {file.name}
              </a>
            </li>
          ))}
        </ul>
      )}
      {scan.status === "pending" && (
        <ReviewButtons kind="scan" id={scan.id} name={`the ${scan.scan} report`} />
      )}
    </article>
  );
}
