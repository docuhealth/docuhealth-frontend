import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import {
  FormDialog,
  FormDialogBody,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/dashboard/form-dialog";
import { Button } from "@/components/ui/button";
import { useAddReportInfo } from "@/features/patient/api/pending-support";
import { SupportMessageField } from "@/features/patient/components/support-message-field";
import { MESSAGE_MAX } from "@/features/patient/lib/support";
import { getErrorMessage } from "@/lib/api";

const addInfoSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Tell us what to add")
    .max(MESSAGE_MAX, `Keep it to ${MESSAGE_MAX} characters`),
});
type AddInfoValues = z.input<typeof addInfoSchema>;

/** "Add more information" to an open report. TODO(api): pending (`pending-support.ts`). */
export function ReportAddInfoDialog({
  reportId,
  open,
  onOpenChange,
}: {
  reportId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange}>
      {/* Remounts on each open, so it starts fresh. */}
      {open && <AddInfoForm reportId={reportId} onDone={() => onOpenChange(false)} />}
    </FormDialog>
  );
}

function AddInfoForm({ reportId, onDone }: { reportId: string; onDone: () => void }) {
  const add = useAddReportInfo(reportId);
  const form = useForm<AddInfoValues>({
    resolver: zodResolver(addInfoSchema),
    defaultValues: { message: "" },
  });
  const message = useWatch({ control: form.control, name: "message" });
  const submit = form.handleSubmit((values) =>
    add.mutate(values.message.trim(), {
      onSuccess: () => {
        toast.success("Added to your report");
        onDone();
      },
      onError: (error) => toast.error(getErrorMessage(error)),
    }),
  );
  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-col">
      <FormDialogHeader
        title="Add more information"
        description="Anything that helps whoever is checking your report."
      />
      <FormDialogBody>
        <SupportMessageField
          label="What would you like to add?"
          placeholder="e.g. the right date, or who you saw"
          required
          length={message.length}
          error={form.formState.errors.message}
          registration={form.register("message")}
        />
      </FormDialogBody>
      <FormDialogFooter>
        <Button
          type="submit"
          className="h-11 px-5 type-body-sm-medium"
          disabled={add.isPending}
          aria-busy={add.isPending}
        >
          Add to report
        </Button>
      </FormDialogFooter>
    </form>
  );
}
