import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import {
  FormDialog,
  FormDialogBody,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/dashboard/form-dialog";
import { RequiredMark } from "@/components/required-mark";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { useEvaluateGoal } from "@/features/clinical/api/care-plan-writes";
import type { CarePlanGoal } from "@/features/clinical/api/notes";
import {
  type EvaluationAction,
  evaluationActionLabels,
  type Outcome,
  outcomeLabels,
} from "@/features/clinical/lib/care-plans";
import { getErrorMessage } from "@/lib/api";

const NOTE_MAX = 1000;

/**
 * Evaluate a goal: how it's going (which becomes its status), whether to keep going or revise
 * it, and a note. It doesn't resolve the problem: that's done on the problem.
 */
export function CarePlanEvaluateDialog({
  goal,
  onClose,
}: {
  goal: CarePlanGoal;
  onClose: () => void;
}) {
  const evaluate = useEvaluateGoal();
  const [outcome, setOutcome] = useState<Outcome | "">("");
  const [action, setAction] = useState<EvaluationAction>("continue");
  const [note, setNote] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const noteMissing = !note.trim();
  const noteTooLong = note.trim().length > NOTE_MAX;

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (!outcome || noteMissing || noteTooLong) return;
    evaluate.mutate(
      { goalId: goal.id, outcome, action, note: note.trim() },
      {
        onSuccess: () => {
          toast.success("The goal is evaluated.");
          onClose();
        },
        onError: (error) => toast.error(getErrorMessage(error)),
      },
    );
  }

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()}>
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
        <FormDialogHeader title="Evaluate goal" description={goal.description} />
        <FormDialogBody>
          <FieldSet data-invalid={submitted && !outcome}>
            <FieldLegend variant="label" className="flex items-center gap-1">
              How is it going? <RequiredMark />
            </FieldLegend>
            <RadioGroup
              value={outcome}
              onValueChange={(value) => setOutcome(value as Outcome)}
              className="flex flex-wrap gap-x-5 gap-y-3"
            >
              {Object.entries(outcomeLabels).map(([value, label]) => (
                <Field key={value} orientation="horizontal" className="w-auto">
                  <RadioGroupItem value={value} id={`outcome-${value}`} />
                  <FieldLabel htmlFor={`outcome-${value}`} className="font-normal">
                    {label}
                  </FieldLabel>
                </Field>
              ))}
            </RadioGroup>
            {submitted && !outcome && <FieldError>Choose how the goal is going.</FieldError>}
          </FieldSet>

          <FieldSet>
            <FieldLegend variant="label">What next?</FieldLegend>
            <RadioGroup
              value={action}
              onValueChange={(value) => setAction(value as EvaluationAction)}
              className="flex flex-wrap gap-x-5 gap-y-3"
            >
              {Object.entries(evaluationActionLabels).map(([value, label]) => (
                <Field key={value} orientation="horizontal" className="w-auto">
                  <RadioGroupItem value={value} id={`action-${value}`} />
                  <FieldLabel htmlFor={`action-${value}`} className="font-normal">
                    {label}
                  </FieldLabel>
                </Field>
              ))}
            </RadioGroup>
          </FieldSet>

          <Field data-invalid={submitted && (noteMissing || noteTooLong)}>
            <FieldLabel htmlFor="evaluation-note" className="gap-1">
              Note <RequiredMark />
            </FieldLabel>
            <Textarea
              id="evaluation-note"
              placeholder="e.g. No redness on the sacrum after 3 days of turning"
              aria-required
              aria-invalid={submitted && (noteMissing || noteTooLong)}
              className="min-h-24 bg-card"
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
            {submitted && noteMissing && <FieldError>Write what you found.</FieldError>}
            {noteTooLong && (
              <FieldError>Keep the note to {NOTE_MAX.toLocaleString()} characters.</FieldError>
            )}
          </Field>
        </FormDialogBody>
        <FormDialogFooter>
          <Button type="submit" loading={evaluate.isPending} className="h-11 px-5 type-heading-sm">
            Save evaluation
          </Button>
        </FormDialogFooter>
      </form>
    </FormDialog>
  );
}
