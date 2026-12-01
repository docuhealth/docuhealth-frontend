import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import {
  FormDialog,
  FormDialogBody,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/dashboard/form-dialog";
import { RequiredMark } from "@/components/required-mark";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import {
  type EditDuration,
  partCountsQuery,
  type RecordPart,
  type Share,
  type ShareChange,
  useUpdateShare,
} from "@/features/patient/api/pending-sharing";
import { SectionLabel } from "@/features/patient/components/patient-ui";
import { ShareChoiceChips } from "@/features/patient/components/share-choice-chips";
import { ShareDoneStep } from "@/features/patient/components/share-done-step";
import { SharePartSwitches } from "@/features/patient/components/share-part-switches";
import {
  accessLabels,
  closestEditDuration,
  editDurationLabels,
  editEndHint,
} from "@/features/patient/lib/sharing";
import { getErrorMessage } from "@/lib/api";

const levels = { view: accessLabels.view, download: accessLabels.download };

/**
 * "Edit access" for a running share: what they can see, how, and for how long from now; then
 * "Access updated!". TODO(api): saving is pending (`pending-sharing.ts`).
 */
export function ShareEditDialog({
  share,
  open,
  onOpenChange,
}: {
  share: Share;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange}>
      {/* Remounts on each open, so it starts from the share as it is. */}
      {open && <EditSteps share={share} />}
    </FormDialog>
  );
}

function EditSteps({ share }: { share: Share }) {
  const update = useUpdateShare();
  const { data: counts = [] } = useQuery(partCountsQuery());
  const [now] = useState(() => new Date());
  const [items, setItems] = useState<RecordPart[]>(share.items);
  const [access, setAccess] = useState<ShareChange["access"]>(
    share.access === "download" ? "download" : "view",
  );
  const [duration, setDuration] = useState<EditDuration>(() => closestEditDuration(share, now));
  const [submitted, setSubmitted] = useState(false);
  const [saved, setSaved] = useState(false);

  if (saved) {
    return (
      <ShareDoneStep
        title="Access updated!"
        description={`${share.recipient.name} will be notified of the changes to their access.`}
      />
    );
  }

  const noItems = submitted && items.length === 0;
  return (
    <>
      <FormDialogHeader
        title="Edit access"
        description={`Change what ${share.recipient.name} can see and for how long.`}
      />
      <form
        noValidate
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(true);
          if (items.length === 0) return;
          update.mutate(
            { id: share.id, items, access, duration },
            {
              onSuccess: () => setSaved(true),
              onError: (error) => toast.error(getErrorMessage(error)),
            },
          );
        }}
      >
        <FormDialogBody>
          <section className="flex flex-col gap-2">
            <SectionLabel>What they can see</SectionLabel>
            <SharePartSwitches value={items} counts={counts} onChange={setItems} />
            {noItems && <FieldError>Choose at least one part of your record</FieldError>}
          </section>
          <section className="flex flex-col gap-2">
            <p className="flex gap-1 type-body-sm-medium text-fg-heading">
              Access level? <RequiredMark />
            </p>
            <ShareChoiceChips
              name="share-access"
              legend="Access level"
              options={levels}
              value={access}
              onChange={setAccess}
            />
          </section>
          <section className="flex flex-col gap-2">
            <p className="flex gap-1 type-body-sm-medium text-fg-heading">
              How long? <RequiredMark />
            </p>
            <ShareChoiceChips
              name="share-duration"
              legend="How long"
              options={editDurationLabels}
              value={duration}
              onChange={setDuration}
            />
            <p className="type-caption text-fg-caption">{editEndHint(duration, now)}</p>
          </section>
        </FormDialogBody>
        <FormDialogFooter>
          <Button type="submit" loading={update.isPending} className="h-11 px-5 type-heading-sm">
            Save changes
          </Button>
        </FormDialogFooter>
      </form>
    </>
  );
}
