import { zodResolver } from "@hookform/resolvers/zod";
import { PlusIcon, TrashIcon } from "@phosphor-icons/react";
import { useFieldArray, useForm } from "react-hook-form";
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
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useWriteCarePlan } from "@/features/clinical/api/note-writes";
import {
  type CarePlanFormValues,
  carePlanFormSchema,
  emptyCarePlanProblem,
} from "@/features/clinical/lib/note-schemas";
import { getErrorMessage } from "@/lib/api";

type NoteTarget = { hin: string; admissionId: string; patientName: string };

/**
 * The nurse's new care plan: a name, then one or more nursing problems, each with its goals and
 * interventions (one per line). Goals are evaluated later, on the plan itself.
 */
export function CarePlanDialog({
  open,
  onOpenChange,
  target,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: NoteTarget;
}) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange}>
      {/* Mounted only while open, so every plan starts blank. */}
      {open && <CarePlanForm target={target} onDone={() => onOpenChange(false)} />}
    </FormDialog>
  );
}

function CarePlanForm({ target, onDone }: { target: NoteTarget; onDone: () => void }) {
  const write = useWriteCarePlan();
  const form = useForm<CarePlanFormValues>({
    resolver: zodResolver(carePlanFormSchema),
    defaultValues: { name: "", problems: [emptyCarePlanProblem] },
  });
  const problems = useFieldArray({ control: form.control, name: "problems" });
  const { errors } = form.formState;

  function onSubmit(plan: CarePlanFormValues) {
    write.mutate(
      { hin: target.hin, admissionId: target.admissionId, plan },
      {
        onSuccess: () => {
          toast.success("The care plan is saved.");
          onDone();
        },
        onError: (error) => toast.error(getErrorMessage(error)),
      },
    );
  }

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      noValidate
      className="flex min-h-0 flex-1 flex-col"
    >
      <FormDialogHeader
        title="New care plan"
        description={`The nursing problems and how they’ll be handled, for ${target.patientName}.`}
      />
      <FormDialogBody>
        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor="care-plan-name" className="gap-1">
            Plan name <RequiredMark />
          </FieldLabel>
          <Input
            id="care-plan-name"
            placeholder="e.g. Pressure area care"
            aria-required
            aria-invalid={!!errors.name}
            className="h-11 bg-card"
            {...form.register("name")}
          />
          <FieldError errors={[errors.name]} />
        </Field>

        {problems.fields.map((problem, index) => {
          const error = errors.problems?.[index];
          const id = (name: string) => `care-plan-${index}-${name}`;
          return (
            <FieldSet key={problem.id} className="gap-4 rounded-xl border bg-surface p-4">
              <div className="flex items-center justify-between gap-3">
                <FieldLegend variant="label" className="type-body-sm-medium text-fg-heading">
                  Problem {index + 1}
                </FieldLegend>
                {problems.fields.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove problem ${index + 1}`}
                    className="text-error-500 hover:bg-error-100 hover:text-error-500"
                    onClick={() => problems.remove(index)}
                  >
                    <TrashIcon />
                  </Button>
                )}
              </div>
              <Field data-invalid={!!error?.description}>
                <FieldLabel htmlFor={id("description")} className="gap-1">
                  Problem <RequiredMark />
                </FieldLabel>
                <Input
                  id={id("description")}
                  placeholder="e.g. Risk of pressure sores"
                  aria-required
                  aria-invalid={!!error?.description}
                  className="h-11 bg-card"
                  {...form.register(`problems.${index}.description`)}
                />
                <FieldError errors={[error?.description]} />
              </Field>
              {(
                [
                  ["goals", "Goals", "e.g. Skin stays intact through the stay"],
                  ["interventions", "Interventions", "e.g. Turn every 2 hours"],
                ] as const
              ).map(([name, label, placeholder]) => (
                <Field key={name}>
                  <FieldLabel htmlFor={id(name)}>{label}</FieldLabel>
                  <Textarea
                    id={id(name)}
                    placeholder={placeholder}
                    aria-describedby={`${id(name)}-hint`}
                    className="min-h-20 bg-card"
                    {...form.register(`problems.${index}.${name}`)}
                  />
                  <p id={`${id(name)}-hint`} className="type-caption text-fg-caption">
                    One per line.
                  </p>
                </Field>
              ))}
            </FieldSet>
          );
        })}

        <Button
          type="button"
          variant="outline"
          className="h-10 self-start px-4 type-body-sm-medium text-primary"
          onClick={() => problems.append(emptyCarePlanProblem)}
        >
          <PlusIcon data-icon="inline-start" />
          Add another problem
        </Button>
      </FormDialogBody>
      <FormDialogFooter>
        <Button type="submit" loading={write.isPending} className="h-11 px-5 type-heading-sm">
          Save plan
        </Button>
      </FormDialogFooter>
    </form>
  );
}
