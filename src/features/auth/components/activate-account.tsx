import { UserCircleCheckIcon } from "@phosphor-icons/react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  buildSessionFromLoginResponse,
  useCompleteUpgrade,
  useVerifyPatientSignupCode,
} from "@/features/auth/api/mutations";
import { AccountCreatedDialog } from "@/features/auth/components/account-created-dialog";
import { ActivateContactForm } from "@/features/auth/components/activate-contact-form";
import { AuthNotice } from "@/features/auth/components/auth-header";
import { CreateLoginForm } from "@/features/auth/components/create-login-form";
import { VerifyCodeForm } from "@/features/auth/components/verify-code-form";
import type { CreateLoginValues, SignupContactValues } from "@/features/auth/lib/schemas";
import { errorCode, getErrorMessage } from "@/lib/api";
import { getPostLoginDestination, type Session, useAuthStore } from "@/stores/auth-store";

const TOTAL_STEPS = 2;

/**
 * Someone whose guardian gave them their own login (Family & proxy → Set up teen account): the
 * phone or email the code went to, the code, then a password. Their HIN and records stay the same.
 * TODO(api): the code comes without a link, so they type the contact themselves, the page can't
 * name the guardian, and only the guardian can send another code.
 */
export function ActivateAccount() {
  const navigate = useNavigate();
  const [step, setStep] = useState<"contact" | "code" | "login" | "exists">("contact");
  const [contact, setContact] = useState<SignupContactValues>();
  const [signupToken, setSignupToken] = useState<string>();
  // Kept here until they've read their HIN: a saved session leaves this page at once.
  const [created, setCreated] = useState<Session>();

  const verifyCode = useVerifyPatientSignupCode();
  const complete = useCompleteUpgrade();

  const typed = contact ? contact[contact.method] : "";

  async function verify(code: string) {
    if (!contact) return;
    try {
      const { signup_token } = await verifyCode.mutateAsync({ [contact.method]: typed, code });
      setSignupToken(signup_token);
      setStep("login");
    } catch (error) {
      if (errorCode(error) === "account_exists") setStep("exists");
      else toast.error(getErrorMessage(error));
    }
  }

  async function createLogin({ password, dob }: CreateLoginValues) {
    if (!signupToken) return;
    try {
      const response = await complete.mutateAsync({ signup_token: signupToken, password, dob });
      setCreated(
        buildSessionFromLoginResponse(response, { accountType: "patient", identifier: typed }),
      );
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  if (step === "exists") {
    return (
      <div className="flex flex-col gap-8">
        <AuthNotice icon={<UserCircleCheckIcon />} title="This already has an account">
          <p className="type-body-sm-regular text-muted-foreground">
            {typed} belongs to another DocuHealth account. If it’s yours, log in. If not, ask your
            guardian to send the invite to a number or email that only you use.
          </p>
        </AuthNotice>
        <div className="flex flex-col gap-3">
          <Button asChild className="h-12 w-full">
            <Link to="/login">Log in</Link>
          </Button>
          <Button
            variant="outline"
            onClick={() => setStep("contact")}
            className="h-12 w-full bg-card"
          >
            Use a different one
          </Button>
        </div>
      </div>
    );
  }

  if (step === "login") {
    const needsNin = created?.nextStep === "nin_not_verified";
    return (
      <>
        <CreateLoginForm step={2} totalSteps={TOTAL_STEPS} onSubmit={createLogin} />
        <AccountCreatedDialog
          open={!!created}
          hin={created?.user.hin ?? ""}
          description={
            needsNin
              ? "Your Health ID stays the same. Next, we’ll check your NIN, then you’re in."
              : "Your Health ID stays the same. Show it at any DocuHealth facility so every visit lands in your record."
          }
          actionLabel={needsNin ? "Continue" : "Go to Home"}
          onDone={() => {
            if (!created) return;
            useAuthStore.getState().setSession(created);
            void navigate({ to: getPostLoginDestination(created) });
          }}
        />
      </>
    );
  }

  if (step === "code" && contact) {
    return (
      <VerifyCodeForm
        sentTo={typed}
        channel={contact.method === "phone" ? "sms" : "email"}
        description={`Your guardian set up an account for you. Enter the code we sent to ${typed}.`}
        step={1}
        totalSteps={TOTAL_STEPS}
        onEdit={() => setStep("contact")}
        onVerified={verify}
        noCodeHelp="No code, or it’s been over 10 minutes? Ask your guardian to send the invite again."
      />
    );
  }

  return (
    <ActivateContactForm
      defaultValues={contact}
      onContinue={(values) => {
        setContact(values);
        setStep("code");
      }}
    />
  );
}
