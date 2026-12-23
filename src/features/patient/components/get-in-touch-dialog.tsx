import { ChatCircleDotsIcon, EnvelopeSimpleIcon, HeadsetIcon } from "@phosphor-icons/react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { RecordList } from "@/features/patient/components/patient-ui";
import { RelatedRow } from "@/features/patient/components/related-row";
import { SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_PHONE_LINK } from "@/lib/support";

/** "Get in touch": message support (opens the message form), call, or email. */
export function GetInTouchDialog({
  open,
  onOpenChange,
  onMessage,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMessage: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex flex-col gap-4 p-5 sm:max-w-md">
        <DialogTitle className="type-caption-medium tracking-wide text-fg-caption uppercase">
          Get in touch
        </DialogTitle>
        <DialogDescription className="sr-only">
          Send us a message, call or email support.
        </DialogDescription>
        <RecordList label="Ways to get in touch">
          <RelatedRow
            icon={<ChatCircleDotsIcon />}
            title="Send us a message"
            detail="Replies in about 4 hours"
            onClick={onMessage}
          />
          <RelatedRow
            icon={<HeadsetIcon />}
            title="Call support"
            detail={`${SUPPORT_PHONE} · during support hours`}
            href={SUPPORT_PHONE_LINK}
          />
          <RelatedRow
            icon={<EnvelopeSimpleIcon />}
            title="Email"
            detail={SUPPORT_EMAIL}
            href={`mailto:${SUPPORT_EMAIL}`}
          />
        </RecordList>
      </DialogContent>
    </Dialog>
  );
}
