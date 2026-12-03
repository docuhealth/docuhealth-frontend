import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { FormDialogBody, FormDialogHeader } from "@/components/dashboard/form-dialog";
import { FileDropzone } from "@/components/file-dropzone";
import { RequiredMark } from "@/components/required-mark";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { accessHistoryQuery } from "@/features/patient/api/pending-sharing";
import type { NewReport, ReportKind } from "@/features/patient/api/pending-support";
import { SupportChips } from "@/features/patient/components/support-chips";
import { SupportDeviceSwitch } from "@/features/patient/components/support-device-switch";
import { SupportMessageField } from "@/features/patient/components/support-message-field";
import { SupportNote } from "@/features/patient/components/support-note";
import { SupportRecordPicker } from "@/features/patient/components/support-record-picker";
import { SupportSelect } from "@/features/patient/components/support-select";
import {
  accessRequests,
  appIssuePlaces,
  deviceLine,
  MESSAGE_MAX,
  recordLabel,
  recordProblems,
  reportableRecords,
  type ReportableRecord,
  reportCopy,
  reportTitle,
  supportTopics,
} from "@/features/patient/lib/support";
import { useVisits } from "@/features/patient/lib/use-visits";
import { formatDayMonth, formatTime } from "@/lib/format";
import { compareTimes } from "@/lib/compare-times";

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

/** The fields every kind shares; which are required depends on the kind. */
function reportFormSchema(kind: ReportKind) {
  return z
    .object({
      topic: z.string(),
      recordId: z.string(),
      problem: z.string(),
      accessId: z.string(),
      request: z.string(),
      message: z.string().trim().max(MESSAGE_MAX, `Keep it to ${MESSAGE_MAX} characters`),
      files: z.array(
        z.instanceof(File).refine((file) => file.size <= MAX_ATTACHMENT_BYTES, "Over 10 MB"),
      ),
      device: z.boolean(),
    })
    .superRefine((values, context) => {
      const need = (path: keyof typeof values, message: string) => {
        if (!values[path]) context.addIssue({ code: "custom", path: [path], message });
      };
      if (kind === "message" || kind === "problem") {
        need("topic", kind === "message" ? "Choose what it’s about" : "Choose where it happened");
        need("message", "Tell us what happened");
      }
      if (kind === "incorrect") {
        need("recordId", "Choose the record that’s wrong");
        need("problem", "Choose what’s wrong");
      }
      if (kind === "access") {
        need("accessId", "Choose the access you didn’t expect");
        need("request", "Choose what we should do");
      }
    });
}
type ReportFormValues = z.input<ReturnType<typeof reportFormSchema>>;

/**
 * What to fill in before the patient starts: the record they reported from, or the access (by
 * its access-history id, else the latest at `facility`).
 */
export type ReportPrefill = { record?: ReportableRecord; facility?: string; accessId?: string };

/**
 * The message or report itself, by kind:
 * - message: what it's about, the message, attachments;
 * - problem ("App issue"): where it happened, what happened, screenshots, device details;
 * - incorrect ("Wrong information"): which record, what's wrong, more detail;
 * - access ("Unexpected access"): which access, what we should do, anything else.
 */
export function SupportReportForm({
  kind,
  prefill,
  pending,
  onSubmit,
}: {
  kind: ReportKind;
  prefill?: ReportPrefill;
  pending: boolean;
  onSubmit: (report: NewReport) => void;
}) {
  const copy = reportCopy[kind];
  const { data: visits = [] } = useVisits();
  const { data: history = [] } = useQuery({ ...accessHistoryQuery(), enabled: kind === "access" });
  const fromVisits = reportableRecords(visits);
  const records =
    prefill?.record && !fromVisits.some((record) => record.id === prefill.record?.id)
      ? [prefill.record, ...fromVisits]
      : fromVisits;
  // Access by others, newest first; the patient's own sharing isn't "unexpected".
  const accesses = history
    .filter((event) => !event.byPatient)
    .toSorted((a, b) => compareTimes(b.at, a.at));
  const prefillAccess =
    prefill?.accessId ??
    (prefill?.facility && accesses.find((event) => event.facility === prefill.facility)?.id) ??
    "";
  const device = deviceLine(navigator.userAgent);

  const form = useForm<ReportFormValues>({
    resolver: zodResolver(reportFormSchema(kind)),
    defaultValues: {
      topic: "",
      recordId: prefill?.record?.id ?? "",
      problem: "",
      accessId: prefillAccess,
      request: "",
      message: "",
      files: [],
      device: true,
    },
  });
  const message = useWatch({ control: form.control, name: "message" });
  // The access history may arrive after the form opens.
  useEffect(() => {
    if (prefillAccess && !form.getValues("accessId")) form.setValue("accessId", prefillAccess);
  }, [prefillAccess, form]);
  const { errors } = form.formState;

  const submit = form.handleSubmit((values) => {
    const record = records.find((each) => each.id === values.recordId);
    const access = accesses.find((each) => each.id === values.accessId);
    const fields = {
      kind,
      topic: values.topic || null,
      problem: (kind === "access" ? values.request : values.problem) || null,
      who: access?.viewer.name ?? null,
      facility: (kind === "access" ? access?.facility : record?.facility) ?? null,
    };
    onSubmit({
      ...fields,
      title: reportTitle({ ...fields, recordName: record?.name ?? null }),
      record: record ? recordLabel(record) : null,
      when: access?.at ?? null,
      message: values.message.trim(),
      device: kind === "problem" && values.device ? device : null,
      accessId: access?.id ?? null,
      // TODO(api): no uploads yet; only the names go.
      attachments: values.files.map((file) => file.name),
    });
  });

  const chips = (name: "topic" | "problem", legend: string, options: readonly string[]) => (
    <Controller
      name={name}
      control={form.control}
      render={({ field, fieldState }) => (
        <FieldSet data-invalid={fieldState.invalid}>
          <FieldLegend variant="label" className="flex gap-1">
            {legend} <RequiredMark />
          </FieldLegend>
          <SupportChips
            options={options}
            value={field.value}
            onChange={field.onChange}
            invalid={fieldState.invalid}
          />
          <FieldError errors={[fieldState.error]} />
        </FieldSet>
      )}
    />
  );

  const select = (
    name: "accessId" | "request",
    label: string,
    options: { value: string; label: string }[],
  ) => (
    <Controller
      name={name}
      control={form.control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={`report-${name}`} className="gap-1">
            {label} <RequiredMark />
          </FieldLabel>
          <SupportSelect
            id={`report-${name}`}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            options={options}
            invalid={fieldState.invalid}
          />
          {name === "accessId" && options.length === 0 && (
            <p className="type-caption text-fg-caption">No one else has opened your record yet.</p>
          )}
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );

  const attachments = (label: string, accept: string, hint: string) => (
    <Controller
      name="files"
      control={form.control}
      render={({ field, fieldState }) => {
        const perFile = Array.isArray(fieldState.error)
          ? (fieldState.error as ({ message?: string } | undefined)[]).map(
              (error) => error?.message,
            )
          : undefined;
        return (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="reportFiles">
              {label} <span className="font-normal text-fg-caption">(optional)</span>
            </FieldLabel>
            <FileDropzone
              id="reportFiles"
              layout="thumbnails"
              files={field.value}
              onFilesChange={field.onChange}
              accept={accept}
              hint={hint}
              invalid={fieldState.invalid}
              fileErrors={perFile}
            />
          </Field>
        );
      }}
    />
  );

  const messageField = (label: string, required: boolean) => (
    <SupportMessageField
      label={label}
      placeholder={copy.placeholder}
      required={required}
      length={message.length}
      error={errors.message}
      registration={form.register("message")}
    />
  );

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-col">
      <FormDialogHeader title={copy.title} description={copy.description} />
      <FormDialogBody>
        {kind === "message" && (
          <>
            {chips("topic", "What do you need help with?", supportTopics)}
            {messageField("Your message", true)}
            {attachments(
              "Attachments",
              "image/*,.pdf",
              "Screenshots, receipts or PDFs up to 10 MB",
            )}
          </>
        )}

        {kind === "problem" && (
          <>
            {chips("topic", "Where did it happen?", appIssuePlaces)}
            {messageField("What happened?", true)}
            {attachments("Screenshots", "image/*", "Screenshots up to 10 MB each")}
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
          </>
        )}

        {kind === "incorrect" && (
          <>
            <Controller
              name="recordId"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="reportRecord" className="gap-1">
                    Which record? <RequiredMark />
                  </FieldLabel>
                  <SupportRecordPicker
                    id="reportRecord"
                    records={records}
                    value={field.value}
                    onChange={field.onChange}
                    invalid={fieldState.invalid}
                  />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            {chips("problem", "What’s wrong?", recordProblems)}
            {messageField("Tell us more", false)}
            <SupportNote>
              We’ll send this to the facility that added the record to check. Your record only
              changes if the facility corrects it.
            </SupportNote>
          </>
        )}

        {kind === "access" && (
          <>
            {select(
              "accessId",
              "Which access?",
              accesses.map((event) => ({
                value: event.id,
                label: [
                  event.viewer.name,
                  event.facility,
                  `${formatDayMonth(new Date(event.at))}, ${formatTime(new Date(event.at))}`,
                ]
                  .filter(Boolean)
                  .join(" · "),
              })),
            )}
            {select(
              "request",
              "What should we do?",
              accessRequests.map((request) => ({ value: request, label: request })),
            )}
            {messageField("Anything else", false)}
            <SupportNote>
              If you shared your record by mistake, you can stop sharing any time from Sharing &amp;
              privacy.
            </SupportNote>
          </>
        )}
      </FormDialogBody>
      <footer className="border-t px-6 py-6 short:py-3">
        <Button
          type="submit"
          className="h-11 w-full type-heading-sm"
          disabled={pending}
          aria-busy={pending}
        >
          {kind === "message" ? "Send Message" : "Send report"}
        </Button>
      </footer>
    </form>
  );
}
