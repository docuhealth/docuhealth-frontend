import { type LinkProps, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import {
  useForgotPassword,
  useResetPassword,
  useVerifyForgotPasswordOtp,
} from "@/features/auth/api/mutations";
import { NewPasswordForm } from "@/features/auth/components/new-password-form";
import { RequestResetForm } from "@/features/auth/components/request-reset-form";
import { VerifyCodeForm } from "@/features/auth/components/verify-code-form";
import type { ForgotPasswordValues, ResetPasswordValues } from "@/features/auth/lib/schemas";
import { fieldErrorMessage, getErrorMessage } from "@/lib/api";
import type { AccountType } from "@/stores/auth-store";

const copy = {
  individual: {
    accountType: "patient" as AccountType,
    description:
      "Enter your registered email or phone number and we’ll send you a code to reset your password.",
    loginTo: "/login",
    allowPhone: true,
  },
  hospital: {
    accountType: "staff" as AccountType,
    description:
      "Enter your facility’s registered email and we’ll send you a code to reset your password.",
    loginTo: "/hospital/login",
    allowPhone: false,
  },
  // The API wants no account type for DocuHealth's own admins.
  dhadmin: {
    accountType: null,
    description: "Enter your admin email and we’ll send you a code to reset your password.",
    loginTo: "/admin/login",
    allowPhone: false,
  },
  support: {
    accountType: null,
    description: "Enter your support email and we’ll send you a code to reset your password.",
    loginTo: "/support/login",
    allowPhone: false,
  },
} satisfies Record<
  string,
  {
    accountType: AccountType | null;
    description: string;
    loginTo: LinkProps["to"];
    allowPhone: boolean;
  }
>;

/**
 * Password reset: email (or a patient's phone), then the code we send to it, then the new
 * password. Keeps what was entered so "Change" can go back to it. `audience` picks the copy and
 * which login to return to. The API answers the same whether or not the account exists.
 */
export function PasswordReset({ audience }: { audience: keyof typeof copy }) {
  const { accountType, description, loginTo, allowPhone } = copy[audience];
  const navigate = useNavigate();
  const [step, setStep] = useState<"identifier" | "code" | "password">("identifier");
  const [identifier, setIdentifier] = useState("");
  // From the verified code; kept in memory only, for the new password (one use, 10 minutes).
  const [resetPass, setResetPass] = useState<string | null>(null);

  const forgotPasswordMutation = useForgotPassword();
  const verifyOtpMutation = useVerifyForgotPasswordOtp();
  const resetPasswordMutation = useResetPassword();

  async function requestReset(values: ForgotPasswordValues) {
    try {
      const entered = values.identifier.trim();
      await forgotPasswordMutation.mutateAsync({
        identifier: entered,
        account_type: accountType ?? undefined,
      });
      setIdentifier(entered);
      setStep("code");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  async function verifyCode(code: string) {
    try {
      const { resetPass } = await verifyOtpMutation.mutateAsync({
        identifier,
        otp: code,
        account_type: accountType ?? undefined,
      });
      setResetPass(resetPass);
      setStep("password");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  async function resetPassword(values: ResetPasswordValues) {
    if (!resetPass) {
      setStep("identifier");
      return;
    }
    try {
      await resetPasswordMutation.mutateAsync({
        reset_pass: resetPass,
        new_password: values.password,
      });
      setResetPass(null);
      // The reset signs the account out everywhere, this browser included.
      toast.success("Password updated. Log in with your new password.");
      await navigate({ to: loginTo });
    } catch (error) {
      // The pass lasts 10 minutes and works once: a new code is needed.
      if (fieldErrorMessage(error, "reset_pass")) {
        setResetPass(null);
        toast.error("That code has expired or was already used. Ask for a new code and try again.");
        setStep("identifier");
        return;
      }
      toast.error(getErrorMessage(error));
    }
  }

  if (step === "password") {
    return <NewPasswordForm title="Create new password" onSubmit={resetPassword} />;
  }

  if (step === "code") {
    return (
      <VerifyCodeForm
        sentTo={identifier}
        channel={identifier.includes("@") ? "email" : "sms"}
        title={allowPhone ? "Enter your code" : "Verify your email"}
        login={{ prompt: "Remember your password?", to: loginTo }}
        onEdit={() => setStep("identifier")}
        onVerified={verifyCode}
        onResend={async () => {
          await forgotPasswordMutation.mutateAsync({
            identifier,
            account_type: accountType ?? undefined,
          });
        }}
      />
    );
  }

  return (
    <RequestResetForm
      description={description}
      submitLabel="Send code"
      loginTo={loginTo}
      allowPhone={allowPhone}
      defaultIdentifier={identifier}
      onSubmit={requestReset}
    />
  );
}
