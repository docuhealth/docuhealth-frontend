import { ShieldCheckIcon } from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { FormDialog } from "@/components/dashboard/form-dialog";
import { Button } from "@/components/ui/button";
import { useSendClaimCode } from "@/features/patient/api/pending-life-stage";
import { StageChangeStep } from "@/features/patient/components/stage-change-step";
import { useLifeStage } from "@/features/patient/lib/use-life-stage";
import { usePatient } from "@/features/patient/lib/use-patient";
import { getErrorMessage } from "@/lib/api";

const REMIND_AFTER = 24 * 60 * 60 * 1000;
const reminderKey = (hin: string) => `docuhealth.claim-later.${hin}`;

function putOff(hin: string) {
  try {
    return Date.now() - Number(localStorage.getItem(reminderKey(hin)) ?? 0) < REMIND_AFTER;
  } catch {
    return false;
  }
}

/**
 * "Your record is now yours", on the home of someone who turned 18 with a teen login: starts
 * claiming the account, or asks again tomorrow. TODO(api): see `pending-life-stage.ts`.
 */
export function ClaimAccountDialog() {
  const stage = useLifeStage();
  const { name, hin } = usePatient();
  if (stage?.stage !== "claim" || !hin) return null;
  return <ClaimAccount key={hin} name={name} hin={hin} dob={stage.dob} />;
}

function ClaimAccount({ name, hin, dob }: { name: string; hin: string; dob: string }) {
  const navigate = useNavigate();
  const sendCode = useSendClaimCode();
  const [open, setOpen] = useState(() => !putOff(hin));

  const later = () => {
    try {
      localStorage.setItem(reminderKey(hin), String(Date.now()));
    } catch {
      // Storage blocked: it asks again the next time the page loads.
    }
    setOpen(false);
  };

  return (
    <FormDialog open={open} onOpenChange={(next) => !next && later()}>
      <StageChangeStep
        icon={ShieldCheckIcon}
        tone="success"
        title="Your record is now yours"
        description="Claim your account to finish moving to adult care. It takes about 2 minutes."
        person={{ name, dob, hin }}
        change="Teen → Adult"
        listTitle="What happens next"
        points={[
          {
            topic: "login",
            title: "Verify it’s you",
            detail: "Confirm with your NIN and set a new password.",
          },
          {
            topic: "access",
            title: "You decide who sees your record",
            detail: "Parent access has ended. You can share it again anytime.",
          },
          {
            topic: "records",
            title: "Nothing is lost",
            detail: "Your full history, results and vaccines stay in your record.",
          },
        ]}
      >
        <Button
          type="button"
          loading={sendCode.isPending}
          className="h-11 px-5 type-heading-sm"
          onClick={() =>
            sendCode.mutate(undefined, {
              onSuccess: () => void navigate({ to: "/claim-account" }),
              onError: (error) => toast.error(getErrorMessage(error)),
            })
          }
        >
          Claim my account
        </Button>
      </StageChangeStep>
    </FormDialog>
  );
}
