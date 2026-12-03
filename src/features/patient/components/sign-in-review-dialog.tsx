import { CheckIcon, ShieldCheckIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { FormDialog } from "@/components/dashboard/form-dialog";
import { DialogDescription } from "@/components/ui/dialog";
import { useChangePassword } from "@/features/patient/api/account";
import { type Activity, useConfirmSignIn } from "@/features/patient/api/pending-settings";
import { PasswordForm } from "@/features/patient/components/password-form";
import { SignInDetailsStep } from "@/features/patient/components/sign-in-details-step";
import type { PasswordValues } from "@/features/patient/lib/settings";
import { getErrorMessage } from "@/lib/api";

type Step = "details" | "confirm" | "password";

/**
 * A sign-in from the recent activity: its details, then either "it was me" or securing the
 * account: confirm, then a new password (the API needs the current one too). Changing the
 * password (`PATCH /api/auth/password`) signs the account out on every device, the unknown one
 * and this one included, so they sign in again with the new password.
 */
export function SignInReviewDialog({
  activity,
  onClose,
}: {
  activity: Activity;
  onClose: () => void;
}) {
  const [step, setStep] = useState<Step>("details");
  const [securing, setSecuring] = useState(false);
  const confirm = useConfirmSignIn();
  const changePassword = useChangePassword();
  const device = activity.signIn?.device ?? "device";

  const itWasMe = () => {
    if (!activity.isNew) return onClose();
    confirm.mutate(activity.id, {
      onSettled: onClose,
      onError: (error) => toast.error(getErrorMessage(error)),
    });
  };

  // On success every device is signed out and this one goes to the login page (useChangePassword).
  const secure = (values: PasswordValues) => {
    setSecuring(true);
    changePassword.mutate(values, {
      onError: (error) => {
        toast.error(getErrorMessage(error));
        setSecuring(false);
      },
    });
  };

  if (step === "confirm") {
    return (
      <ConfirmDialog
        tone="danger"
        icon={<ShieldCheckIcon weight="fill" />}
        title="Secure your account?"
        confirmLabel="Continue"
        pending={false}
        onClose={onClose}
        onConfirm={() => setStep("password")}
      >
        <DialogDescription className="type-body-sm-regular text-fg-body">
          If you didn’t sign in on this {device}, we’ll lock it out and secure your account.
        </DialogDescription>
        <ul
          aria-label="What happens"
          className="flex flex-col gap-2 rounded-xl border bg-surface p-4"
        >
          {[
            `Sign out the ${device} and every other device`,
            "Set a new password for your account",
          ].map((line) => (
            <li key={line} className="flex items-center gap-2 type-body-sm-regular text-fg-body">
              <CheckIcon aria-hidden className="size-4 shrink-0 text-success-700" />
              {line}
            </li>
          ))}
        </ul>
      </ConfirmDialog>
    );
  }

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()}>
      {step === "details" && (
        <SignInDetailsStep
          activity={activity}
          confirming={confirm.isPending}
          onConfirm={itWasMe}
          onSecure={() => setStep("confirm")}
        />
      )}
      {step === "password" && (
        <PasswordForm
          title="Set a new password"
          description={`Enter your current password, then a new one. We’ll sign out the ${device} and every other device, this one too.`}
          submitLabel="Secure my account"
          pending={securing}
          onBack={() => setStep("confirm")}
          onSubmit={secure}
        />
      )}
    </FormDialog>
  );
}
