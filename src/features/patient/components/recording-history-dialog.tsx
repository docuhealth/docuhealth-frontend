import { useQuery } from "@tanstack/react-query";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { FormDialog, FormDialogFooter, FormDialogHeader } from "@/components/dashboard/form-dialog";
import { recordingsQuery } from "@/features/patient/api/health-records";
import { RecordList, RecordRow } from "@/features/patient/components/patient-ui";
import { Tag } from "@/features/patient/components/tag";
import { UnverifiedTag } from "@/features/patient/components/unverified-tag";
import { dated } from "@/features/patient/lib/dated";

const titles = { "blood-groups": "Blood group", genotypes: "Genotype" } as const;

/**
 * Every blood group or genotype recorded for the patient, newest first: where and when, and
 * whether a doctor confirmed it (the Health tile shows the latest confirmed one).
 */
export function RecordingHistoryDialog({
  kind,
  onClose,
}: {
  kind: "blood-groups" | "genotypes";
  onClose: () => void;
}) {
  const { data, isError } = useQuery(recordingsQuery(kind));
  const title = titles[kind];
  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()}>
      <FormDialogHeader
        title={title}
        description={`Every ${title.toLowerCase()} recorded for you, newest first.`}
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
        {!data && !isError ? (
          <ListSkeleton />
        ) : !data?.length ? (
          <p className="type-body-sm-regular text-fg-caption">
            {isError ? "This couldn’t be loaded. Try again later." : "Nothing recorded yet."}
          </p>
        ) : (
          <RecordList label={`${title} history`}>
            {data.map((recording) => (
              <RecordRow
                key={recording.id}
                title={recording.value}
                detail={[
                  recording.addedByPatient ? "Added by you" : recording.facility,
                  recording.source,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                meta={dated(recording.at)}
                status={
                  recording.verification === "refuted" ? (
                    <Tag tone="neutral">Ruled out</Tag>
                  ) : recording.verified ? (
                    <Tag tone="success">Confirmed</Tag>
                  ) : (
                    <UnverifiedTag />
                  )
                }
              />
            ))}
          </RecordList>
        )}
      </div>
      <FormDialogFooter closeLabel="Close" />
    </FormDialog>
  );
}
