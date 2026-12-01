import { ClockCounterClockwiseIcon, PlusIcon, XIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { type ProxyGrant, useProxyAction } from "@/features/patient/api/family";
import { FamilyDoneStep } from "@/features/patient/components/family-done-step";
import { RecordList } from "@/features/patient/components/patient-ui";
import { RelatedRow } from "@/features/patient/components/related-row";
import { getErrorMessage } from "@/lib/api";

/**
 * "Remove access" for a proxy: what removing means, then (once `POST …/proxies/{sqid}/end` has
 * answered) "Proxy removed!". `onClose` runs on Cancel; `onRemoved` once the success is closed.
 */
export function ProxyRemoveDialog({
  grant,
  onClose,
  onRemoved,
}: {
  grant: ProxyGrant;
  onClose: () => void;
  onRemoved: () => void;
}) {
  const end = useProxyAction();
  const [removed, setRemoved] = useState(false);
  const { name, firstName: first } = grant.proxy;

  return (
    <Dialog open onOpenChange={(open) => !open && (removed ? onRemoved() : onClose())}>
      <DialogContent showCloseButton={false} className="gap-0 p-0 sm:max-w-md">
        {removed ? (
          <FamilyDoneStep
            title="Proxy removed!"
            description={`${name} can no longer view or manage your health records. Anything they shared or booked before today stays in your account.`}
          />
        ) : (
          <div className="flex flex-col gap-5 p-6">
            <header className="flex flex-col items-center gap-3 text-center">
              <span className="grid size-16 place-content-center rounded-full bg-error-100">
                <span className="grid size-11 place-content-center rounded-full bg-error-500 text-white">
                  <XIcon weight="bold" className="size-6" />
                </span>
              </span>
              <DialogTitle className="type-h4 text-fg-heading">Remove access</DialogTitle>
              <DialogDescription className="max-w-90 type-body-sm-regular text-fg-caption">
                {name} won’t be able to act for you anymore. We’ll let {first} know.
              </DialogDescription>
            </header>
            <RecordList label="What removing means">
              <RelatedRow
                icon={<XIcon />}
                title="Access removed"
                detail="No more viewing, booking or paying for you"
              />
              <RelatedRow
                icon={<ClockCounterClockwiseIcon />}
                title="History preserved"
                detail={`What ${first} did before stays in your access history`}
              />
              <RelatedRow
                icon={<PlusIcon />}
                title="Add again"
                detail={`You can add ${first} as a proxy again later`}
              />
            </RecordList>
            <div className="grid grid-cols-2 gap-3">
              <Button
                type="button"
                variant="outline"
                className="h-11 type-heading-sm"
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="h-11 bg-error-500 type-heading-sm text-white hover:bg-error-500/90"
                loading={end.isPending}
                onClick={() =>
                  end.mutate(
                    { id: grant.id, action: "end" },
                    {
                      onSuccess: () => setRemoved(true),
                      onError: (error) => toast.error(getErrorMessage(error)),
                    },
                  )
                }
              >
                Remove
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
