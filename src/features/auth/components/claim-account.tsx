import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { AccountCreatedDialog } from "@/features/auth/components/account-created-dialog";
import { ClaimDetailsForm } from "@/features/auth/components/claim-details-form";
import { VerifyCodeForm } from "@/features/auth/components/verify-code-form";
import {
  useClaimAccount,
  useSendClaimCode,
  useVerifyClaimCode,
} from "@/features/patient/api/pending-life-stage";
import type { ClaimDetailsValues } from "@/features/auth/lib/schemas";
import { getErrorMessage } from "@/lib/api";
import { maskNigerianMobile } from "@/lib/phone";
import { useAuthStore } from "@/stores/auth-store";

const TOTAL_STEPS = 2;

/**
 * Someone who turned 18 with a teen login takes over their account ("Claim my account" on their
 * home, which sent the code): the code, then their NIN, address, emergency contact and a new
 * password. TODO(api): see `patient/api/pending-life-stage.ts`.
 */
export function ClaimAccount() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.session?.user);
  const [step, setStep] = useState<"code" | "details">("code");
  const [claimed, setClaimed] = useState(false);
  const sendCode = useSendClaimCode();
  const verifyCode = useVerifyClaimCode();
  const claim = useClaimAccount();

  async function verify(code: string) {
    try {
      await verifyCode.mutateAsync(code);
      setStep("details");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  async function finish(details: ClaimDetailsValues) {
    try {
      await claim.mutateAsync(details);
      setClaimed(true);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  if (step === "code") {
    return (
      <VerifyCodeForm
        sentTo={user?.phone ? maskNigerianMobile(user.phone) : (user?.email ?? "")}
        channel={user?.phone ? "sms" : "email"}
        step={1}
        totalSteps={TOTAL_STEPS}
        login={null}
        onEdit={() => void navigate({ to: "/patient/settings" })}
        onVerified={verify}
        onResend={async () => {
          await sendCode.mutateAsync();
        }}
      />
    );
  }

  return (
    <>
      <ClaimDetailsForm step={2} totalSteps={TOTAL_STEPS} onSubmit={finish} />
      <AccountCreatedDialog
        open={claimed}
        title="Account claimed!"
        hin={user?.hin ?? ""}
        description="You now manage your own health record. Your HIN stays the same, so nothing changes at the clinic."
        actionLabel="Go to Home"
        onDone={() => void navigate({ to: "/patient" })}
      />
    </>
  );
}
