import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useEffect } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { FormDialogBody, FormDialogHeader } from "@/components/dashboard/form-dialog";
import { RequiredMark } from "@/components/required-mark";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { timelineQuery } from "@/features/patient/api/records";
import { accessHistoryQuery } from "@/features/patient/api/sharing";
import { type NewTicket, ticketOptionsQuery } from "@/features/patient/api/support-tickets";
import { SupportChips } from "@/features/patient/components/support-chips";
import { SupportFilesField } from "@/features/patient/components/support-files-field";
import { SupportMessageField } from "@/features/patient/components/support-message-field";
import { SupportNote } from "@/features/patient/components/support-note";
import { SupportRecordPicker } from "@/features/patient/components/support-record-picker";
import { SupportSelect } from "@/features/patient/components/support-select";
import { isOther } from "@/features/patient/lib/profiles";
import {
  canReport,
  PROFILE,
  profileRecord,
  reportableRecords,
  ticketCopy,
} from "@/features/patient/lib/tickets";
import { useViewedPerson } from "@/features/patient/lib/use-viewed-person";
import { compareTimes } from "@/lib/compare-times";
import { formatDayMonth, formatTime } from "@/lib/format";
import { problemLabels, TICKET_TEXT_MAX, type TicketKind } from "@/lib/support-tickets";

const MAX_FILES = 3;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
/** What the API takes: PDF, JPEG, PNG, WebP or HEIC. Some browsers give a HEIC no type. */
const FILE_NAME = /\.(pdf|jpe?g|png|webp|heic)$/i;

/** The fields every kind shares; which are required depends on the kind. */
const ticketFormSchema = (kind: TicketKind) =>
  z
    .object({
      recordId: z.string(),
      problem: z.string(),
      accessId: z.string(),
      message: z.string().trim().max(TICKET_TEXT_MAX, `Keep it to ${TICKET_TEXT_MAX} characters`),
      files: z
        .array(
          z
            .instanceof(File)
            .refine((file) => FILE_NAME.test(file.name), "Not a PDF or photo")
            .refine((file) => file.size <= MAX_FILE_BYTES, "Over 10 MB"),
        )
        .max(MAX_FILES, `Attach up to ${MAX_FILES} files`),
    })
    .superRefine((values, context) => {
      const need = (path: keyof typeof values, message: string) => {
        if (!values[path]) context.addIssue({ code: "custom", path: [path], message });
      };
      if (kind === "incorrect_information") {
        need("recordId", "Choose the record that’s wrong");
        need("problem", "Choose what’s wrong");
        if (values.problem === "other") need("message", "Tell us what’s wrong");
      }
      if (kind === "unknown_access") need("accessId", "Choose the access you didn’t expect");
      if (kind === "payment_not_showing") need("message", "Tell us about the payment");
    });
type TicketFormValues = z.input<ReturnType<typeof ticketFormSchema>>;

/**
 * What to choose before the patient starts: the record they reported from, by what opens it (as
 * the timeline's `open_as` names it), or the access (by its access-history id, else the latest
 * at `facility`).
 */
export type TicketPrefill = {
  record?: { type: string; id: string };
  facility?: string;
  accessId?: string;
};

/**
 * A report to a facility or DocuHealth, by kind:
 * - wrong information: which record (or their own details), what's wrong, more detail;
 * - unexpected access: which access, anything else;
 * - a payment that isn't showing: what happened, receipts.
 * `problem` is shown above the button, e.g. that it's been reported already.
 */
export function TicketForm({
  kind,
  prefill,
  pending,
  problem,
  onSubmit,
}: {
  kind: TicketKind;
  prefill?: TicketPrefill;
  pending: boolean;
  problem?: ReactNode;
  onSubmit: (ticket: NewTicket) => void;
}) {
  const copy = ticketCopy[kind];
  const viewed = useViewedPerson();
  const { data: options } = useQuery(ticketOptionsQuery());
  const { data: timeline = [], isPending: readingRecords } = useQuery({
    ...timelineQuery(null, null),
    enabled: kind === "incorrect_information",
  });
  const { data: history = [] } = useQuery({
    ...accessHistoryQuery(),
    enabled: kind === "unknown_access",
  });

  // A proxy may only report the records, or only the details, as the API's options say.
  const about = options?.kinds.find(({ code }) => code === "incorrect_information")?.about;
  const can = (what: string) => !about || about.includes(what);
  const records = [
    ...(can("profile") ? [profileRecord] : []),
    ...(can("record") ? reportableRecords(timeline) : []),
  ];
  const prefillRecord =
    (prefill?.record &&
      timeline.find(
        ({ record }) =>
          record?.openAs?.type === prefill.record?.type &&
          record?.openAs?.id === prefill.record?.id,
      )?.record?.id) ??
    "";
  // Access by others, newest first; the patient's own sharing isn't "unexpected".
  const accesses = history
    .filter((event) => !event.byPatient)
    .toSorted((a, b) => compareTimes(b.at, a.at));
  const prefillAccess =
    prefill?.accessId ??
    (prefill?.facility && accesses.find((event) => event.facility === prefill.facility)?.id) ??
    "";

  const form = useForm<TicketFormValues>({
    resolver: zodResolver(ticketFormSchema(kind)),
    defaultValues: {
      recordId: prefillRecord,
      problem: "",
      accessId: prefillAccess,
      message: "",
      files: [],
    },
  });
  const [message, recordId, chosen] = useWatch({
    control: form.control,
    name: ["message", "recordId", "problem"],
  });
  // The records and the access history may arrive after the form opens.
  useEffect(() => {
    if (prefillAccess && !form.getValues("accessId")) form.setValue("accessId", prefillAccess);
    if (prefillRecord && !form.getValues("recordId")) form.setValue("recordId", prefillRecord);
  }, [prefillAccess, prefillRecord, form]);

  const subject = recordId === PROFILE ? "profile" : "record";
  const problems = (
    options?.problems ??
    Object.entries(problemLabels).map(([code, label]) => ({ code, label, about: [subject] }))
  ).filter((each) => each.about.includes(subject));

  const submit = form.handleSubmit((values) => {
    const message = values.message.trim();
    switch (kind) {
      case "incorrect_information": {
        const record = records.find(({ id }) => id === values.recordId);
        if (!record) return;
        onSubmit({
          kind,
          recordId: record.id === PROFILE ? null : record.id,
          recordLabel: record.name,
          problem: values.problem,
          message,
        });
        return;
      }
      case "unknown_access":
        onSubmit({ kind, accessId: values.accessId, message });
        return;
      case "payment_not_showing":
        onSubmit({ kind, message, files: values.files });
    }
  });

  const messageField = (label: string, placeholder: string, required: boolean) => (
    <SupportMessageField
      label={label}
      placeholder={placeholder}
      required={required}
      max={TICKET_TEXT_MAX}
      length={message.length}
      error={form.formState.errors.message}
      registration={form.register("message")}
    />
  );

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-col">
      <FormDialogHeader
        title={copy.title}
        description={
          isOther(viewed)
            ? `${copy.description} This is about ${viewed.name}’s record.`
            : copy.description
        }
      />
      <FormDialogBody>
        {!canReport(options, kind) && (
          <SupportNote>You can’t send this kind of report for this person.</SupportNote>
        )}
        {kind === "incorrect_information" && (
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
                    loading={readingRecords}
                    value={field.value}
                    onChange={(id) => {
                      field.onChange(id);
                      // The problems to choose from can differ between a record and the details.
                      form.setValue("problem", "");
                    }}
                    invalid={fieldState.invalid}
                  />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            <Controller
              name="problem"
              control={form.control}
              render={({ field, fieldState }) => (
                <FieldSet data-invalid={fieldState.invalid}>
                  <FieldLegend variant="label" className="flex gap-1">
                    What’s wrong? <RequiredMark />
                  </FieldLegend>
                  <SupportChips
                    options={problems.map(({ code, label }) => ({ value: code, label }))}
                    value={field.value}
                    onChange={field.onChange}
                    invalid={fieldState.invalid}
                  />
                  <FieldError errors={[fieldState.error]} />
                </FieldSet>
              )}
            />
            {messageField("Tell us more", "What it should say, if you know", chosen === "other")}
            <SupportNote>
              {subject === "profile"
                ? "DocuHealth will check this. Your details only change once it’s confirmed."
                : "We’ll send this to the facility that added the record to check. The record only changes if they correct it."}
            </SupportNote>
          </>
        )}

        {kind === "unknown_access" && (
          <>
            <Controller
              name="accessId"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="report-accessId" className="gap-1">
                    Which access? <RequiredMark />
                  </FieldLabel>
                  <SupportSelect
                    id="report-accessId"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    options={accesses.map((event) => ({
                      value: event.id,
                      label: [
                        event.viewer.name,
                        event.facility,
                        `${formatDayMonth(new Date(event.at))}, ${formatTime(new Date(event.at))}`,
                      ]
                        .filter(Boolean)
                        .join(" · "),
                    }))}
                    invalid={fieldState.invalid}
                  />
                  {accesses.length === 0 && (
                    <p className="type-caption text-fg-caption">
                      No one else has opened this record yet.
                    </p>
                  )}
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            {messageField("Anything else", "Add anything that helps us look into it", false)}
            <SupportNote>
              If you shared your record by mistake, you can stop sharing any time from Sharing &amp;
              privacy.
            </SupportNote>
          </>
        )}

        {kind === "payment_not_showing" && (
          <>
            {messageField(
              "What happened?",
              "What you paid for, the amount, the date and how you paid",
              true,
            )}
            <Controller
              name="files"
              control={form.control}
              render={({ field, fieldState }) => (
                <SupportFilesField
                  label="Receipts"
                  accept="application/pdf,image/jpeg,image/png,image/webp,image/heic,.heic"
                  hint="Up to 3 PDFs or photos, 10 MB each"
                  files={field.value}
                  onChange={field.onChange}
                  error={fieldState.error}
                />
              )}
            />
          </>
        )}
        {problem}
      </FormDialogBody>
      <footer className="border-t px-6 py-6 short:py-3">
        <Button
          type="submit"
          className="h-11 w-full type-heading-sm"
          disabled={pending || !canReport(options, kind)}
          aria-busy={pending}
        >
          Send report
        </Button>
      </footer>
    </form>
  );
}
