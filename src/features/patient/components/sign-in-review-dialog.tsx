import { CheckIcon, ShieldCheckIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { FormDialog } from "@/components/dashboard/form-dialog";
import { DialogDescription } from "@/components/ui/dialog";
import { useChangePassword } from "@/features/patient/api/account";
import {
  type Activity,
  useConfirmSignIn,
  useSignOutDevice,
} from "@/features/patient/api/pending-settings";
import { FamilyDoneStep } from "@/features/patient/components/family-done-step";
import { PasswordForm } from "@/features/patient/components/password-form";
import { SignInDetailsStep } from "@/features/patient/components/sign-in-details-step";
import type { PasswordValues } from "@/features/patient/lib/settings";
import { getErrorMessage } from "@/lib/api";

type Step = "details" | "confirm" | "password" | "done";

/**
 * A sign-in from the recent activity: its details, then either "it was me" or securing the
 * account: confirm, a new password (the API needs the current one too), and done. The password
 * changes first (`PATCH /api/auth/password`), then the device is signed out. TODO(api): signing a
 * device out isn't in the API yet, so off the mock server only the password changes, and the done
 * step says so.
 */
export function SignInReviewDialog({
  activity,
  onClose,
}: {
  activity: Activity;
  onClose: () => void;
}) {
  const [step, setStep] = useState<Step>("details");
  const [deviceSignedOut, setDeviceSignedOut] = useState(false);
  const [securing, setSecuring] = useState(false);
  const confirm = useConfirmSignIn();
  const changePassword = useChangePassword();
  const signOutDevice = useSignOutDevice();
  const device = activity.signIn?.device ?? "device";
  const deviceId = activity.signIn?.deviceId ?? null;

  const itWasMe = () => {
    if (!activity.isNew) return onClose();
    confirm.mutate(activity.id, {
      onSettled: onClose,
      onError: (error) => toast.error(getErrorMessage(error)),
    });
  };

  const secure = async (values: PasswordValues) => {
    setSecuring(true);
    try {
      await changePassword.mutateAsync(values);
    } catch (error) {
      toast.error(getErrorMessage(error));
      setSecuring(false);
      return;
    }
    let signedOut = false;
    if (deviceId) {
      try {
        await signOutDevice.mutateAsync(deviceId);
        signedOut = true;
      } catch {
        // Not in the API yet: the done step says the device is still signed in.
      }
    }
    setDeviceSignedOut(signedOut);
    setSecuring(false);
    setStep("done");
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
          {[`Sign out the ${device} straight away`, "Set a new password for your account"].map(
            (line) => (
              <li key={line} className="flex items-center gap-2 type-body-sm-regular text-fg-body">
                <CheckIcon aria-hidden className="size-4 shrink-0 text-success-700" />
                {line}
              </li>
            ),
          )}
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
          description={`Enter your current password, then a new one. We’ll sign out the ${device} too.`}
          submitLabel="Secure my account"
          pending={securing}
          onBack={() => setStep("confirm")}
          onSubmit={(values) => void secure(values)}
        />
      )}
      {step === "done" && (
        <FamilyDoneStep
          title={deviceSignedOut ? "Your account is secure" : "Your password is changed"}
          description={
            deviceSignedOut
              ? `The ${device} has been signed out and your password has been changed.`
              : `Your password has been changed. Signing out the ${device} from here isn’t available yet.`
          }
        />
      )}
    </FormDialog>
  );
}
