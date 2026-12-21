import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { FormDialog } from "@/components/dashboard/form-dialog";
import {
  type ReadyShare,
  type Share,
  type ShareRequest,
  type StartedShare,
  useResendShareCode,
  useStartShare,
  useVerifyShare,
} from "@/features/patient/api/sharing";
import { ShareDetailsStep } from "@/features/patient/components/share-details-step";
import { ShareReadyStep } from "@/features/patient/components/share-ready-step";
import { ShareVerifyStep } from "@/features/patient/components/share-verify-step";
import { errorCode, getErrorMessage } from "@/lib/api";

/**
 * "Share my record": who and what, then the one-time code, then the access code to pass on.
 * `onStop` takes the share back from the last step (the dialog closes first). `prefill` starts
 * step 1 from an earlier share ("Share again"). Without a verified phone or email the code can't
 * be sent, so the patient is sent to Settings to add one.
 */
export function ShareDialog({
  open,
  onOpenChange,
  onStop,
  prefill,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStop: (share: Share) => void;
  prefill?: Partial<ShareRequest>;
}) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange}>
      {/* Remounts on each open, so it starts fresh. */}
      {open && (
        <ShareSteps
          prefill={prefill ?? null}
          onStop={(share) => {
            onOpenChange(false);
            onStop(share);
          }}
        />
      )}
    </FormDialog>
  );
}

function ShareSteps({
  prefill,
  onStop,
}: {
  prefill: Partial<ShareRequest> | null;
  onStop: (share: Share) => void;
}) {
  const start = useStartShare();
  const resend = useResendShareCode();
  const verify = useVerifyShare();
  const navigate = useNavigate();
  const [details, setDetails] = useState<Partial<ShareRequest> | null>(prefill);
  const [started, setStarted] = useState<StartedShare | null>(null);
  const [ready, setReady] = useState<ReadyShare | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);

  if (ready) return <ShareReadyStep ready={ready} onStop={() => onStop(ready.share)} />;

  if (started) {
    return (
      <ShareVerifyStep
        sentTo={started.sentTo}
        byEmail={started.byEmail}
        pending={verify.isPending}
        error={codeError}
        onBack={() => {
          setStarted(null);
          setCodeError(null);
        }}
        onResend={() => resend.mutateAsync(started.requestId).then(setStarted)}
        onVerify={(code) => {
          setCodeError(null);
          verify.mutate(
            { requestId: started.requestId, code },
            {
              onSuccess: setReady,
              onError: (error) => setCodeError(getErrorMessage(error)),
            },
          );
        }}
      />
    );
  }

  return (
    <ShareDetailsStep
      defaultValues={details}
      pending={start.isPending}
      onSubmit={(share) => {
        setDetails(share);
        start.mutate(share, {
          onSuccess: setStarted,
          onError: (error) =>
            errorCode(error) === "contact_required"
              ? toast.error(getErrorMessage(error), {
                  action: {
                    label: "Settings",
                    onClick: () => void navigate({ to: "/patient/settings" }),
                  },
                })
              : toast.error(getErrorMessage(error)),
        });
      }}
    />
  );
}
