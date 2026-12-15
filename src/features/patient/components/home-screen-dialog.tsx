import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { HomeScreenSteps } from "@/features/patient/components/home-screen-steps";

/** How an iPhone or iPad gets notifications: add DocuHealth to the home screen first. */
export function HomeScreenDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Get notifications on your iPhone</DialogTitle>
          <DialogDescription>
            Apple shows notifications only from apps on your home screen. Add DocuHealth there once;
            it takes a few seconds.
          </DialogDescription>
        </DialogHeader>
        <HomeScreenSteps />
        <DialogFooter>
          <Button className="w-full sm:w-auto" onClick={() => onOpenChange(false)}>
            Got it
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
