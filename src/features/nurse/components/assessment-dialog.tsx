import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Controller, FormProvider, useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  FormDialog,
  FormDialogBody,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/dashboard/form-dialog";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { VitalsFields } from "@/components/dashboard/vitals-fields";
import { OptionalMark } from "@/components/optional-mark";
import { RequiredMark } from "@/components/required-mark";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { useNursingAssessment } from "@/features/nurse/api/mutations";
import { savedAssessmentQuery } from "@/features/nurse/api/queries";
import {
  type QueueEntry,
  type SavedAssessment,
  type Triage,
  triageLabels,
} from "@/features/nurse/api/schemas";
import {
  type AssessmentInput,
  type AssessmentValues,
  assessmentSchema,
} from "@/features/nurse/lib/schemas";
import { getErrorMessage } from "@/lib/api";
import { formatDayAndTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { emptyVitals } from "@/lib/vitals-form";

/**
 * The nursing assessment of a checked-in patient: vitals, triage and notes. "Send to doctor"
 * passes them on to the doctors' queue; "Record and close" ends the visit here. A visit assessed
 * before (closed, then reopened) opens with what was recorded, to change or send on.
 */
export function AssessmentDialog({
  entry,
  onClose,
}: {
  entry: QueueEntry | null;
  onClose: () => void;
}) {
  return (
    <FormDialog open={!!entry} onOpenChange={(open) => !open && onClose()}>
      {/* Mounted only while open, so one patient's readings never show for another. */}
      {entry && <Assessment entry={entry} onDone={onClose} />}
    </FormDialog>
  );
}

/** The form, once it's known whether this visit has an assessment to go on from. */
function Assessment({ entry, onDone }: { entry: QueueEntry; onDone: () => void }) {
  const { data: saved, isPending, isError } = useQuery(savedAssessmentQuery(entry.id));
  if (isPending) {
    return (
      <>
        <FormDialogHeader
          title="Nursing assessment"
          description={`${entry.patient.name}: vitals, triage and notes.`}
        />
        <FormDialogBody>
          <ListSkeleton />
        </FormDialogBody>
      </>
    );
  }
  return (
    <AssessmentForm entry={entry} saved={saved ?? null} loadFailed={isError} onDone={onDone} />
  );
}

function AssessmentForm({
  entry,
  saved,
  loadFailed,
  onDone,
}: {
  entry: QueueEntry;
  saved: SavedAssessment | null;
  /** Whether there's an earlier assessment couldn't be told. */
  loadFailed: boolean;
  onDone: () => void;
}) {
  const assess = useNursingAssessment();
  // Which button sent the form, for the button's spinner.
  const [sending, setSending] = useState<"doctor" | "close" | null>(null);
  const form = useForm<AssessmentInput, unknown, AssessmentValues>({
    resolver: zodResolver(assessmentSchema),
    defaultValues: {
      vitals: saved?.vitals ?? emptyVitals,
      triage: saved?.triage ?? "",
      notes: saved?.notes ?? "",
    },
  });
  const { errors } = form.formState;
  const recorded = saved && formatDayAndTime(new Date(saved.at));
  const notice = recorded
    ? `This is what was recorded: ${recorded.day}, ${recorded.time}. Change what you need, then send it to the doctor or close the visit.`
    : loadFailed &&
      "We couldn’t check for an earlier assessment of this visit. If there was one, close this and try again.";

  const submit = (sendToDoctor: boolean) =>
    form.handleSubmit(({ vitals, triage, notes }) => {
      setSending(sendToDoctor ? "doctor" : "close");
      assess.mutate(
        { id: entry.id, vitals, triage, notes, sendToDoctor },
        {
          onSuccess: () => {
            toast.success(
              sendToDoctor
                ? `${entry.patient.name} is sent to the doctor.`
                : `${entry.patient.name}’s assessment is recorded and the visit closed.`,
            );
            onDone();
          },
          onError: (error) => toast.error(getErrorMessage(error)),
          onSettled: () => setSending(null),
        },
      );
    });

  return (
    <FormProvider {...form}>
      <form
        onSubmit={(event) => void submit(true)(event)}
        noValidate
        className="flex min-h-0 flex-1 flex-col"
      >
        <FormDialogHeader
          title="Nursing assessment"
          description={`${entry.patient.name}: vitals, triage and notes.`}
        />
        <FormDialogBody>
          {notice && (
            <p
              className={cn(
                "rounded-lg px-4 py-3 type-body-sm-regular",
                loadFailed ? "bg-warning-100 text-warning-700" : "bg-brand-50 text-fg-heading",
              )}
            >
              {notice}
            </p>
          )}
          <VitalsFields idPrefix="assessment" />

          <Controller
            name="triage"
            control={form.control}
            render={({ field, fieldState }) => (
              <FieldSet data-invalid={fieldState.invalid}>
                <FieldLegend variant="label" className="flex gap-1">
                  Triage <RequiredMark />
                </FieldLegend>
                <RadioGroup
                  name={field.name}
                  value={field.value}
                  onValueChange={field.onChange}
                  aria-invalid={fieldState.invalid}
                  className="flex flex-wrap gap-5"
                >
                  {(Object.entries(triageLabels) as [Triage, string][]).map(([value, label]) => (
                    <Field key={value} orientation="horizontal" className="w-auto">
                      <RadioGroupItem value={value} id={`triage-${value}`} />
                      <FieldLabel htmlFor={`triage-${value}`} className="font-normal">
                        {label}
                      </FieldLabel>
                    </Field>
                  ))}
                </RadioGroup>
                <FieldError errors={[fieldState.error]} />
              </FieldSet>
            )}
          />

          <Field data-invalid={!!errors.notes}>
            <FieldLabel htmlFor="assessmentNotes" className="gap-1">
              Notes <OptionalMark />
            </FieldLabel>
            <Textarea
              id="assessmentNotes"
              placeholder="What the patient came in with, and anything the doctor should know"
              aria-invalid={!!errors.notes}
              className="min-h-24 bg-card"
              {...form.register("notes")}
            />
            <FieldError errors={[errors.notes]} />
          </Field>
        </FormDialogBody>
        <FormDialogFooter>
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant="outline"
              loading={sending === "close"}
              disabled={assess.isPending}
              onClick={(event) => void submit(false)(event)}
              className="h-11 bg-card px-5 type-body-sm-medium"
            >
              Record and close
            </Button>
            <Button
              type="submit"
              loading={sending === "doctor"}
              disabled={assess.isPending}
              className="h-11 px-5 type-heading-sm"
            >
              Send to doctor
            </Button>
          </div>
        </FormDialogFooter>
      </form>
    </FormProvider>
  );
}
