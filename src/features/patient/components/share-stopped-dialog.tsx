import { useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ShareDoneStep } from "@/features/patient/components/share-done-step";

/** "Sharing stopped": `name` can't see the record any more; on to "Your shares", or Done. */
export function ShareStoppedDialog({ name, onClose }: { name: string; onClose: () => void }) {
  const navigate = useNavigate();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="gap-0 p-0 sm:max-w-md">
        <ShareDoneStep
          title="Sharing stopped"
          description={`${name} can no longer see your record. You’ll find this share under Expired in your shares.`}
          secondary={
            <Button
              type="button"
              variant="outline"
              className="type-heading-sm"
              onClick={() => {
                onClose();
                void navigate({ to: "/patient/sharing/shares" });
              }}
            >
              View my shares
            </Button>
          }
        />
      </DialogContent>
    </Dialog>
  );
}
