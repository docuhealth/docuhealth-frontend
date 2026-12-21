import { TrashIcon } from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { Button } from "@/components/ui/button";
import { DialogDescription } from "@/components/ui/dialog";
import { useDeleteDocument } from "@/features/patient/api/health-records";
import { getErrorMessage } from "@/lib/api";

/** Delete an uploaded file, after "Are you sure?", then go back to Documents. */
export function DocumentDeleteButton({ id, title }: { id: string; title: string }) {
  const remove = useDeleteDocument();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <Button
        variant="outline"
        className="h-11 border-error-500 type-heading-sm text-error-500 hover:bg-error-100 hover:text-error-500"
        onClick={() => setConfirming(true)}
      >
        <TrashIcon data-icon="inline-start" />
        Delete
      </Button>
      {confirming && (
        <ConfirmDialog
          tone="danger"
          icon={<TrashIcon />}
          title="Delete document"
          confirmLabel="Delete"
          pending={remove.isPending}
          onClose={() => setConfirming(false)}
          onConfirm={() =>
            remove.mutate(id, {
              onSuccess: () => {
                toast.success(`${title} was deleted.`);
                void navigate({ to: "/patient/health/documents" });
              },
              onError: (error) => toast.error(getErrorMessage(error)),
            })
          }
        >
          <DialogDescription className="type-body-sm-regular text-fg-body">
            Are you sure? {title} will be removed from your documents. This can’t be undone.
          </DialogDescription>
        </ConfirmDialog>
      )}
    </>
  );
}
