import { FileTextIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { CardSkeleton } from "@/components/dashboard/skeletons";
import { notificationRecordQuery, type RecordTarget } from "@/features/patient/api/notifications";
import { PageHeading } from "@/features/patient/components/page-heading";
import { DetailRows } from "@/features/patient/components/patient-ui";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { Tag } from "@/features/patient/components/tag";
import { getErrorMessage } from "@/lib/api";

const headings: Record<RecordTarget, string> = {
  lab_result: "Test result",
  scan_result: "Scan result",
  soap_note: "Consultation note",
  inpatient_discharge: "Discharge summary",
};

/**
 * A result, consultation note or discharge summary a notification opened: what it is, who and
 * when, then its rows. Someone acting as a proxy can't open these yet (a 404): they're told so.
 */
export function NotificationRecordPage({ target, id }: { target: RecordTarget; id: string }) {
  const { data, error } = useQuery(notificationRecordQuery(target, id));
  const heading = (
    <PageHeading title={headings[target]} back={{ to: "/patient", label: "Back to Home" }} />
  );

  if (error) {
    const notFound = isAxiosError(error) && error.response?.status === 404;
    return (
      <>
        {heading}
        <div className="rounded-xl border bg-card">
          <PatientEmpty
            icon={<FileTextIcon />}
            title={notFound ? "This record can't be opened here" : "We couldn’t load this record"}
            description={
              notFound
                ? "It may belong to someone whose care you help with. The notification says what happened."
                : getErrorMessage(error)
            }
          />
        </div>
      </>
    );
  }
  if (!data) {
    return (
      <>
        {heading}
        <CardSkeleton lines={5} />
      </>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {heading}
      <section className="flex flex-col gap-1 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="type-title-sm text-fg-heading">{data.title}</h2>
          {data.status && <Tag tone="neutral">{data.status}</Tag>}
        </div>
        {data.subtitle && <p className="type-caption text-fg-caption">{data.subtitle}</p>}
      </section>
      {data.sections.length > 0 ? (
        <DetailRows rows={data.sections.map(({ label, text }) => [label, text])} />
      ) : (
        <p className="type-body-sm-regular text-fg-caption">Nothing has been added to it yet.</p>
      )}
    </div>
  );
}
