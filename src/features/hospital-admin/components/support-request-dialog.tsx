import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { type Control, Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  FormDialog,
  FormDialogBody,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/dashboard/form-dialog";
import { DraftNotice } from "@/components/draft-notice";
import { RequiredMark } from "@/components/required-mark";
import { SuccessDialog } from "@/components/success-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  type SupportTicketDetail,
  useSendTicket,
} from "@/features/hospital-admin/api/pending-support";
import { SupportAttachmentField } from "@/features/hospital-admin/components/support-attachment-field";
import {
  type TicketFormInput,
  ticketFormSchema,
  type TicketFormValues,
} from "@/features/hospital-admin/lib/support";
import { useFormDraft } from "@/hooks/use-form-draft";
import { getErrorMessage } from "@/lib/api";
import { attachmentOf, ticketCategoryLabels, ticketUrgencyLabels } from "@/lib/facility-tickets";

/**
 * "Send a support request": what's wrong, how urgent it is and, optionally, a screenshot. Once
 * it's sent, "Request sent!" gives its ticket number.
 */
export function SupportRequestDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [sent, setSent] = useState<SupportTicketDetail>();

  return (
    <>
      <FormDialog open={open} onOpenChange={onOpenChange}>
        {/* The form mounts with the dialog, so every opening starts fresh. */}
        <SupportRequestForm
          onSent={(ticket) => {
            onOpenChange(false);
            setSent(ticket);
          }}
        />
      </FormDialog>
      <SuccessDialog
        open={!!sent}
        onOpenChange={(isOpen) => !isOpen && setSent(undefined)}
        title="Request sent!"
        description={
          sent && (
            <>
              Your request has been sent to DocuHealth Support as ticket{" "}
              <strong className="type-body-sm-medium text-fg-heading">#{sent.id}</strong>.{" "}
              {sent.emailReplies
                ? "We’ll reply by email and you can follow its progress here."
                : "You can follow its progress and read our replies here."}
            </>
          )
        }
        primaryAction={{ label: "Done", onClick: () => setSent(undefined) }}
      />
    </>
  );
}

function SupportRequestForm({ onSent }: { onSent: (ticket: SupportTicketDetail) => void }) {
  const send = useSendTicket();
  const form = useForm<TicketFormInput, unknown, TicketFormValues>({
    resolver: zodResolver(ticketFormSchema),
    defaultValues: {
      category: "",
      title: "",
      description: "",
      urgency: "",
      attachment: null,
      emailReplies: false,
    },
  });
  const { errors } = form.formState;
  const draft = useFormDraft(form, {
    form: "hospital-admin:support-request",
    fields: ["category", "title", "description", "urgency", "emailReplies"],
  });

  function onSubmit({ attachment, ...ticket }: TicketFormValues) {
    send.mutate(
      { ...ticket, attachment: attachmentOf(attachment) },
      {
        onSuccess: (sent) => {
          draft.clear();
          onSent(sent);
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
        title="Send a support request"
        description="Tell us what happened. We’ll follow up by email."
      />

      <FormDialogBody>
        <DraftNotice restored={draft.restored} onDiscard={draft.discard} />
        <ChoiceField
          control={form.control}
          name="category"
          label="Issue category"
          placeholder="Select an issue"
          options={ticketCategoryLabels}
        />

        <Field data-invalid={!!errors.title}>
          <FieldLabel htmlFor="ticket-title" className="gap-1">
            Request title <RequiredMark />
          </FieldLabel>
          <Input
            id="ticket-title"
            autoComplete="off"
            placeholder="E.g. Lab results not updating"
            aria-required
            aria-invalid={!!errors.title}
            className="bg-card"
            {...form.register("title")}
          />
          <FieldError errors={[errors.title]} />
        </Field>

        <Field data-invalid={!!errors.description}>
          <FieldLabel htmlFor="ticket-description" className="gap-1">
            Describe the issue <RequiredMark />
          </FieldLabel>
          <Textarea
            id="ticket-description"
            placeholder="What happened, when did it start, and who is affected?"
            aria-required
            aria-invalid={!!errors.description}
            className="min-h-24 bg-card"
            {...form.register("description")}
          />
          <FieldError errors={[errors.description]} />
        </Field>

        <ChoiceField
          control={form.control}
          name="urgency"
          label="How urgent is it?"
          placeholder="Select urgency (Low, Medium, High)"
          options={ticketUrgencyLabels}
        />

        <Controller
          name="attachment"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="ticket-attachment">Attachment (optional)</FieldLabel>
              <SupportAttachmentField
                id="ticket-attachment"
                file={field.value}
                invalid={fieldState.invalid}
                onFileChange={(file) =>
                  form.setValue("attachment", file, { shouldValidate: true, shouldDirty: true })
                }
              />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />

        <Controller
          name="emailReplies"
          control={form.control}
          render={({ field }) => (
            <Field orientation="horizontal" className="w-auto">
              <Checkbox
                id="ticket-email-replies"
                checked={field.value}
                onCheckedChange={(checked) => field.onChange(checked === true)}
              />
              <FieldLabel htmlFor="ticket-email-replies" className="type-body-sm-regular">
                Email me when support replies
              </FieldLabel>
            </Field>
          )}
        />
      </FormDialogBody>

      <FormDialogFooter>
        <Button type="submit" loading={send.isPending} className="h-11 px-5 type-heading-sm">
          Send request
        </Button>
      </FormDialogFooter>
    </form>
  );
}

/** A required dropdown, blank until one is picked. */
function ChoiceField({
  control,
  name,
  label,
  placeholder,
  options,
}: {
  control: Control<TicketFormInput, unknown, TicketFormValues>;
  name: "category" | "urgency";
  label: string;
  placeholder: string;
  options: Record<string, string>;
}) {
  const id = `ticket-${name}`;
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={id} className="gap-1">
            {label} <RequiredMark />
          </FieldLabel>
          <Select
            name={field.name}
            items={options}
            value={field.value || null}
            onValueChange={(value) => field.onChange(value ?? "")}
          >
            <SelectTrigger
              id={id}
              aria-required
              aria-invalid={fieldState.invalid}
              onBlur={field.onBlur}
              className="w-full bg-card"
            >
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(options).map(([value, text]) => (
                <SelectItem key={value} value={value}>
                  {text}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}
