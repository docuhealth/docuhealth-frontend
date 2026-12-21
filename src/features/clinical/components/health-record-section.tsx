import { PlusIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useState } from "react";
import { toast } from "sonner";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import {
  type HealthRecordKind,
  healthRecordsQuery,
  type RecordVisit,
  useSaveHealthRecord,
} from "@/features/clinical/api/health-records";
import { FieldsDialog } from "@/features/clinical/components/fields-dialog";
import { HealthRecordRow } from "@/features/clinical/components/health-record-row";
import {
  type AnyRecord,
  healthRecordKinds,
  recordBody,
  recordValues,
} from "@/features/clinical/lib/health-records";
import { fieldErrorMessage, getErrorMessage } from "@/lib/api";

const reviewDone = { confirmed: "confirmed", presumed: "marked as likely", refuted: "ruled out" };

/** Why the rows couldn't be read: the API reads them only during an open visit. */
function failure(error: unknown) {
  if (isAxiosError(error) && error.response?.status === 400) {
    return (
      fieldErrorMessage(error, "check_in") ??
      fieldErrorMessage(error, "admission") ??
      getErrorMessage(error)
    );
  }
  return "We couldn’t load these. Try again in a moment.";
}

/**
 * One kind of the patient's health record during the visit: its rows, newest first, with Add.
 * A nurse's entry waits for a doctor to confirm it.
 */
export function HealthRecordSection({
  hin,
  kind,
  visit,
  staff,
}: {
  hin: string;
  kind: HealthRecordKind;
  visit: RecordVisit;
  staff: "doctor" | "nurse";
}) {
  const config = healthRecordKinds[kind];
  const { data, error } = useQuery(healthRecordsQuery(hin, kind, visit));
  const save = useSaveHealthRecord(hin, kind, visit);
  // Adding (null id) or correcting a row, when the form is open.
  const [editing, setEditing] = useState<{ record: AnyRecord | null } | null>(null);

  function run(request: Parameters<typeof save.mutate>[0], done: string, close = false) {
    save.mutate(request, {
      onSuccess: () => {
        toast.success(done);
        if (close) setEditing(null);
      },
      onError: (failed) => toast.error(getErrorMessage(failed)),
    });
  }

  return (
    <section
      aria-label={config.title}
      className="flex flex-col rounded-xl border bg-card px-4 py-3"
    >
      <div className="flex items-center justify-between gap-3 border-b pb-3">
        <h3 className="type-h5">{config.title}</h3>
        <Button
          type="button"
          variant="outline"
          className="h-9 px-3 type-body-sm-medium text-primary"
          aria-label={`Add ${config.one}`}
          onClick={() => setEditing({ record: null })}
        >
          <PlusIcon data-icon="inline-start" />
          Add
        </Button>
      </div>
      {error ? (
        <EmptyState compact description={failure(error)} />
      ) : !data ? (
        <ListSkeleton className="py-3" />
      ) : data.length === 0 ? (
        <p className="py-3 type-body-sm-regular text-fg-caption">{config.empty}</p>
      ) : (
        <ul className="flex flex-col divide-y">
          {data.map((row) => {
            const record = { kind, row } as AnyRecord;
            return (
              <HealthRecordRow
                key={row.id}
                record={record}
                staff={staff}
                onCorrect={() => setEditing({ record })}
                onReview={(review) =>
                  run({ id: row.id, review }, `The ${config.one} is ${reviewDone[review]}.`)
                }
              />
            );
          })}
        </ul>
      )}

      <FieldsDialog
        open={!!editing}
        onOpenChange={(open) => !open && setEditing(null)}
        title={editing?.record ? `Correct ${config.one}` : `Add ${config.one}`}
        description={
          staff === "nurse"
            ? "A doctor will confirm it. The patient is told it was recorded."
            : "The patient is told it was recorded."
        }
        fields={config.fields}
        values={editing?.record ? recordValues(editing.record) : undefined}
        saveLabel={editing?.record ? "Save" : "Add"}
        pending={save.isPending}
        onSave={(values) => {
          const data = recordBody(config.fields, values);
          if (editing?.record) {
            run({ id: editing.record.row.id, data }, "The record is corrected.", true);
          } else {
            run({ data }, `The ${config.one} is added.`, true);
          }
        }}
      />
    </section>
  );
}
