import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { FormDialogBody, FormDialogHeader } from "@/components/dashboard/form-dialog";
import { RequiredMark } from "@/components/required-mark";
import { Button } from "@/components/ui/button";
import { FieldError, FieldLegend, FieldSet } from "@/components/ui/field";
import type { NewReport, ReportKind } from "@/features/patient/api/pending-support";
import { SupportChips } from "@/features/patient/components/support-chips";
import { SupportDeviceSwitch } from "@/features/patient/components/support-device-switch";
import { SupportFilesField } from "@/features/patient/components/support-files-field";
import { SupportMessageField } from "@/features/patient/components/support-message-field";
import {
  appIssuePlaces,
  deviceLine,
  MESSAGE_MAX,
  reportCopy,
  reportTitle,
  supportTopics,
} from "@/features/patient/lib/support";

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

const reportFormSchema = (kind: ReportKind) =>
  z.object({
    topic: z
      .string()
      .min(1, kind === "message" ? "Choose what it’s about" : "Choose where it happened"),
    message: z
      .string()
      .trim()
      .min(1, "Tell us what happened")
      .max(MESSAGE_MAX, `Keep it to ${MESSAGE_MAX} characters`),
    files: z.array(
      z.instanceof(File).refine((file) => file.size <= MAX_ATTACHMENT_BYTES, "Over 10 MB"),
    ),
    device: z.boolean(),
  });
type ReportFormValues = z.input<ReturnType<typeof reportFormSchema>>;

/**
 * A message to support (what it's about, the message, attachments) or a problem with the app
 * (where it happened, what happened, screenshots, device details). Pending: see
 * `pending-support.ts`.
 */
export function SupportReportForm({
  kind,
  pending,
  onSubmit,
}: {
  kind: ReportKind;
  pending: boolean;
  onSubmit: (report: NewReport) => void;
}) {
  const copy = reportCopy[kind];
  const message = kind === "message";
  const device = deviceLine(navigator.userAgent);
  const form = useForm<ReportFormValues>({
    resolver: zodResolver(reportFormSchema(kind)),
    defaultValues: { topic: "", message: "", files: [], device: true },
  });
  const typed = useWatch({ control: form.control, name: "message" });

  const submit = form.handleSubmit((values) =>
    onSubmit({
      kind,
      topic: values.topic,
      title: reportTitle({ kind, topic: values.topic }),
      message: values.message.trim(),
      device: !message && values.device ? device : null,
      // TODO(api): no uploads yet; only the names go.
      attachments: values.files.map((file) => file.name),
    }),
  );

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-col">
      <FormDialogHeader title={copy.title} description={copy.description} />
      <FormDialogBody>
        <Controller
          name="topic"
          control={form.control}
          render={({ field, fieldState }) => (
            <FieldSet data-invalid={fieldState.invalid}>
              <FieldLegend variant="label" className="flex gap-1">
                {message ? "What do you need help with?" : "Where did it happen?"} <RequiredMark />
              </FieldLegend>
              <SupportChips
                options={(message ? supportTopics : appIssuePlaces).map((topic) => ({
                  value: topic,
                  label: topic,
                }))}
                value={field.value}
                onChange={field.onChange}
                invalid={fieldState.invalid}
              />
              <FieldError errors={[fieldState.error]} />
            </FieldSet>
          )}
        />
        <SupportMessageField
          label={message ? "Your message" : "What happened?"}
          placeholder={copy.placeholder}
          required
          length={typed.length}
          error={form.formState.errors.message}
          registration={form.register("message")}
        />
        <Controller
          name="files"
          control={form.control}
          render={({ field, fieldState }) => (
            <SupportFilesField
              label={message ? "Attachments" : "Screenshots"}
              accept={message ? "image/*,.pdf" : "image/*"}
              hint={
                message
                  ? "Screenshots, receipts or PDFs up to 10 MB"
                  : "Screenshots up to 10 MB each"
              }
              files={field.value}
              onChange={field.onChange}
              error={fieldState.error}
            />
          )}
        />
        {!message && (
          <Controller
            name="device"
            control={form.control}
            render={({ field }) => (
              <SupportDeviceSwitch
                device={device}
                checked={field.value}
                onChange={field.onChange}
              />
            )}
          />
        )}
      </FormDialogBody>
      <footer className="border-t px-6 py-6 short:py-3">
        <Button
          type="submit"
          className="h-11 w-full type-heading-sm"
          disabled={pending}
          aria-busy={pending}
        >
          {message ? "Send Message" : "Send report"}
        </Button>
      </footer>
    </form>
  );
}
