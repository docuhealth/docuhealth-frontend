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
import { partCountsQuery } from "@/features/patient/api/pending-sharing";
import {
  type RecordPart,
  type Share,
  type ShareDuration,
  shareablePartsQuery,
  shareDurations,
  useUpdateShare,
} from "@/features/patient/api/sharing";
import { SectionLabel } from "@/features/patient/components/patient-ui";
import { ShareChoiceChips } from "@/features/patient/components/share-choice-chips";
import { ShareDoneStep } from "@/features/patient/components/share-done-step";
import { SharePartSwitches } from "@/features/patient/components/share-part-switches";
import {
  accessLabels,
  closestEditDuration,
  durationLabels,
  editEndHint,
  editEnds,
  formatExpiry,
} from "@/features/patient/lib/sharing";
import { getErrorMessage } from "@/lib/api";

/**
 * "Edit access" for a running share: what they can see and how long it lasts, counted from when
 * it was shared (a length that would already be over is greyed out); then "Access updated!". It
 * applies at once: they keep access without entering a code again. Only what changed is sent.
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
  // TODO(api): how many of each part the record holds is pending data.
  const { data: counts = [] } = useQuery(partCountsQuery());
  const { data: parts = [] } = useQuery(shareablePartsQuery());
  const [now] = useState(() => new Date());
  const [items, setItems] = useState<RecordPart[]>(share.items);
  const [first] = useState(() => closestEditDuration(share));
  const [duration, setDuration] = useState<ShareDuration>(first);
  const [submitted, setSubmitted] = useState(false);
  const [saved, setSaved] = useState<Share | null>(null);

  if (saved) {
    return (
      <ShareDoneStep
        title="Access updated!"
        description={`${saved.recipient.name} can see what you chose until ${formatExpiry(saved.expiresAt)}.`}
      />
    );
  }

  const itemsChanged =
    items.length !== share.items.length || items.some((item) => !share.items.includes(item));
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
            {
              id: share.id,
              items: itemsChanged ? items : undefined,
              duration: duration !== first ? duration : undefined,
            },
            {
              onSuccess: setSaved,
              onError: (error) => toast.error(getErrorMessage(error)),
            },
          );
        }}
      >
        <FormDialogBody>
          <section className="flex flex-col gap-2">
            <SectionLabel>What they can see</SectionLabel>
            <SharePartSwitches parts={parts} value={items} counts={counts} onChange={setItems} />
            {noItems && (
              <FieldError>Choose at least one part. To share nothing, stop sharing.</FieldError>
            )}
          </section>
          <section className="flex flex-col gap-1">
            <p className="type-body-sm-medium text-fg-heading">Access level</p>
            {/* TODO(api): a share has no access level yet, so it can't be changed. */}
            <p className="type-body-sm-regular text-fg-body">{accessLabels[share.access]}</p>
          </section>
          <section className="flex flex-col gap-2">
            <p className="flex gap-1 type-body-sm-medium text-fg-heading">
              How long? <RequiredMark />
            </p>
            <ShareChoiceChips
              name="share-duration"
              legend="How long"
              options={durationLabels}
              value={duration}
              onChange={setDuration}
              disabled={shareDurations.filter((each) => editEnds(share, each) <= now)}
            />
            <p className="type-caption text-fg-caption">{editEndHint(share, duration, now)}</p>
          </section>
        </FormDialogBody>
        <FormDialogFooter>
          <Button
            type="submit"
            loading={update.isPending}
            disabled={!itemsChanged && duration === first}
            className="h-11 px-5 type-heading-sm"
          >
            Save changes
          </Button>
        </FormDialogFooter>
      </form>
    </>
  );
}
