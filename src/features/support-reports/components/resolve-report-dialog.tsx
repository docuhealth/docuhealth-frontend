import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircleIcon } from "@phosphor-icons/react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { RequiredMark } from "@/components/required-mark";
import { DialogDescription } from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { type PatientReportDetail, useAnswerReport } from "@/features/support-reports/api/reports";
import { getErrorMessage } from "@/lib/api";
import { TICKET_TEXT_MAX } from "@/lib/support-tickets";

const resolveSchema = z.object({
  note: z
    .string()
    .trim()
    .min(1, "Tell the patient what you found")
    .max(TICKET_TEXT_MAX, `Keep it to ${TICKET_TEXT_MAX} characters`),
});

/** Closes a report with an answer for the patient. It doesn't change the record itself. */
export function ResolveReportDialog({
  report,
  onClose,
}: {
  report: PatientReportDetail;
  onClose: () => void;
}) {
  const answer = useAnswerReport(report.id);
  const form = useForm<z.infer<typeof resolveSchema>>({
    resolver: zodResolver(resolveSchema),
    defaultValues: { note: "" },
  });
  const { errors } = form.formState;

  return (
    <ConfirmDialog
      tone="brand"
      icon={<CheckCircleIcon />}
      title="Resolve report"
      confirmLabel="Resolve"
      pending={answer.isPending}
      onClose={() => !answer.isPending && onClose()}
      onConfirm={() =>
        void form.handleSubmit(({ note }) =>
          answer.mutate(
            { step: "resolve", note },
            {
              onSuccess: () => {
                toast.success(
                  `${report.reference} is resolved. We’ve sent the patient your answer.`,
                );
                onClose();
              },
              onError: (error) => toast.error(getErrorMessage(error)),
            },
          ),
        )()
      }
    >
      <DialogDescription className="type-body-regular text-fg-body">
        {report.patient.name} will read your answer. Resolving doesn’t change the record: correct it
        first if it was wrong.
      </DialogDescription>
      <Field data-invalid={!!errors.note}>
        <FieldLabel htmlFor="resolution-note" className="gap-1">
          Your answer <RequiredMark />
        </FieldLabel>
        <Textarea
          id="resolution-note"
          placeholder="e.g. You’re right. We corrected the date to 3 August."
          aria-required
          aria-invalid={!!errors.note}
          maxLength={TICKET_TEXT_MAX}
          className="min-h-24 bg-card"
          {...form.register("note")}
        />
        <FieldError errors={[errors.note]} />
      </Field>
    </ConfirmDialog>
  );
}
