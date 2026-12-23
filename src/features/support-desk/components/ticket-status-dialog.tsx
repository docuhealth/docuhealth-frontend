import { CheckCircleIcon, SwapIcon } from "@phosphor-icons/react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { FilterSelect } from "@/components/dashboard/filter-select";
import { OptionalMark } from "@/components/optional-mark";
import { DialogDescription } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import {
  type DeskTicketDetail,
  useChangeTicketStatus,
} from "@/features/support-desk/api/pending-desk";
import { deskStatusLabels } from "@/features/support-desk/lib/desk";
import { getErrorMessage } from "@/lib/api";
import type { TicketStatus } from "@/lib/facility-tickets";

/**
 * Moves a ticket on or back, with an optional line the hospital reads on its Progress. `resolving`
 * is "Mark as resolved": the status is already chosen.
 */
export function TicketStatusDialog({
  ticket,
  resolving,
  onClose,
}: {
  ticket: DeskTicketDetail;
  resolving: boolean;
  onClose: () => void;
}) {
  const noteId = useId();
  const change = useChangeTicketStatus(ticket.id);
  const [status, setStatus] = useState<TicketStatus>(resolving ? "resolved" : ticket.status);
  const [note, setNote] = useState("");
  const hospital = ticket.hospital.name;

  function save() {
    // Nothing to say and nowhere to move it.
    if (status === ticket.status && !note.trim()) return onClose();
    change.mutate(
      { status, note: note.trim() },
      {
        onSuccess: () => {
          toast.success(
            status === "resolved"
              ? `Ticket #${ticket.id} is marked as resolved.`
              : `Ticket #${ticket.id} is ${status === "submitted" ? "back in New" : "in progress"}.`,
          );
          onClose();
        },
        onError: (error) => toast.error(getErrorMessage(error)),
      },
    );
  }

  return (
    <ConfirmDialog
      tone="send"
      icon={resolving ? <CheckCircleIcon /> : <SwapIcon />}
      title={resolving ? "Mark as resolved" : "Change status"}
      confirmLabel={resolving ? "Mark as resolved" : "Save status"}
      pending={change.isPending}
      onClose={() => !change.isPending && onClose()}
      onConfirm={save}
    >
      <DialogDescription className="type-body-sm-regular text-fg-body">
        {resolving
          ? `${hospital} will see this ticket as resolved. They can reopen it if the issue comes back.`
          : `${hospital} sees the status on its own ticket.`}
      </DialogDescription>
      {!resolving && (
        <FilterSelect
          label="Status"
          value={status}
          options={deskStatusLabels}
          onChange={setStatus}
          className="w-full"
        />
      )}
      {status !== "submitted" && (
        <Field>
          <FieldLabel htmlFor={noteId} className="gap-1">
            {status === "resolved" ? "What fixed it" : "What you found"} <OptionalMark />
          </FieldLabel>
          <Textarea
            id={noteId}
            placeholder={
              status === "resolved"
                ? "e.g. A failing sync job was repaired"
                : "e.g. We found a time-zone issue and are rolling out a fix"
            }
            className="min-h-24 bg-card"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </Field>
      )}
    </ConfirmDialog>
  );
}
