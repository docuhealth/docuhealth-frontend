import { type ReactNode, useId, useState } from "react";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { RequiredMark } from "@/components/required-mark";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";

/** Write one message to support and send it: a reply, or what's still wrong when reopening. */
export function SupportMessageDialog({
  icon,
  title,
  label,
  placeholder,
  required,
  confirmLabel,
  pending,
  onClose,
  onSend,
}: {
  icon: ReactNode;
  title: string;
  label: string;
  placeholder: string;
  /** What to say when it's sent blank. */
  required: string;
  confirmLabel: string;
  pending: boolean;
  onClose: () => void;
  onSend: (message: string) => void;
}) {
  const id = useId();
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const missing = submitted && !message.trim();

  return (
    <ConfirmDialog
      tone="send"
      icon={icon}
      title={title}
      confirmLabel={confirmLabel}
      pending={pending}
      onClose={() => !pending && onClose()}
      onConfirm={() => {
        setSubmitted(true);
        if (message.trim()) onSend(message.trim());
      }}
    >
      <Field data-invalid={missing}>
        <FieldLabel htmlFor={id} className="gap-1">
          {label} <RequiredMark />
        </FieldLabel>
        <Textarea
          id={id}
          placeholder={placeholder}
          aria-required
          aria-invalid={missing}
          className="min-h-32 bg-card"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />
        {missing && <FieldError>{required}</FieldError>}
      </Field>
    </ConfirmDialog>
  );
}
