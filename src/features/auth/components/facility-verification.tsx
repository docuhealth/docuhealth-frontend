import { CheckCircleIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { SuccessDialog } from "@/components/success-dialog";
import { Button } from "@/components/ui/button";
import {
  useSetFacilityApplicationAdmin,
  useSubmitFacilityApplicationDocuments,
  useVerifyFacilityApplicationAdminCode,
  useVerifyFacilityApplicationEmail,
} from "@/features/auth/api/mutations";
import type { FacilityApplicationSubmitted } from "@/features/auth/api/schemas";
import { AdminDetailsForm } from "@/features/auth/components/admin-details-form";
import { AuthNotice } from "@/features/auth/components/auth-header";
import { FacilityDocumentsForm } from "@/features/auth/components/facility-documents-form";
import { VerifyCodeForm } from "@/features/auth/components/verify-code-form";
import {
  clearProgress,
  loadProgress,
  saveProgress,
  stageFromRefusal,
  type VerificationStep,
} from "@/features/auth/lib/facility-verification-progress";
import type {
  AdminDetailsValues,
  FacilityDocumentsValues,
  OrganisationType,
} from "@/features/auth/lib/schemas";
import { getErrorMessage } from "@/lib/api";

const TOTAL_STEPS = 2;

/**
 * Opened from the facility verification email link (`/hospital/verify?token=...&application=...`):
 * 1. Confirms the official email token on load
 * 2. Captures the primary admin's details (and verifies the admin's email OTP if different from official email)
 * 3. Captures the facility's physical address and licensing documents
 *
 * Progress is kept for the tab, so a refresh carries on: the email is confirmed only once, and a
 * second confirmation the API refuses as already done isn't a broken link.
 */
export function FacilityVerification({
  token,
  application,
}: {
  token: string;
  application: string;
}) {
  const navigate = useNavigate();
  const [saved] = useState(() => loadProgress(application));
  const [step, setStep] = useState<VerificationStep>(saved?.step ?? "admin");
  const [appInfo, setAppInfo] = useState<FacilityApplicationSubmitted | null>(
    saved?.appInfo ?? null,
  );
  const [linkError, setLinkError] = useState<string | null>(null);
  const [alreadySent, setAlreadySent] = useState(false);
  const [admin, setAdmin] = useState<AdminDetailsValues | undefined>(saved?.admin);
  const [documents, setDocuments] = useState<FacilityDocumentsValues>();
  const [completed, setCompleted] = useState(false);

  const verifyEmailMutation = useVerifyFacilityApplicationEmail();
  const setAdminMutation = useSetFacilityApplicationAdmin();
  const verifyAdminOtpMutation = useVerifyFacilityApplicationAdminCode();
  const submitDocumentsMutation = useSubmitFacilityApplicationDocuments();

  const verifiedRef = useRef(false);
  useEffect(() => {
    if (verifiedRef.current) return;
    verifiedRef.current = true;
    // Confirmed earlier in this tab: carry on from the saved step.
    if (saved) return;
    verifyEmailMutation
      .mutateAsync({ application, token })
      .then((info) => {
        setAppInfo(info);
      })
      .catch((error: unknown) => {
        const message = getErrorMessage(error);
        const stage = stageFromRefusal(message);
        // Confirmed before (another tab, or progress that wasn't kept): start at the admin.
        if (stage === "email_verified") return;
        if (stage === "in_review") setAlreadySent(true);
        else setLinkError(message);
      });
  }, [application, token, verifyEmailMutation, saved]);

  useEffect(() => {
    if (completed) clearProgress(application);
    else saveProgress(application, { appInfo, admin, step });
  }, [application, appInfo, admin, step, completed]);

  const facilityType: OrganisationType | undefined = appInfo?.facility_type;

  /** Save the admin; the API emails them a code unless it's the official email. Throws. */
  async function sendAdminDetails(values: AdminDetailsValues) {
    return setAdminMutation.mutateAsync({
      application,
      token,
      email: values.email.trim(),
      profile: {
        firstname: values.firstName.trim(),
        lastname: values.lastName.trim(),
        phone_num: values.phone.trim(),
        role: values.role,
        gender: values.gender,
        specialization: values.specialization?.trim() || undefined,
      },
    });
  }

  async function saveAdminDetails(values: AdminDetailsValues) {
    try {
      const response = await sendAdminDetails(values);
      setAdmin(values);
      if (response.email_verified === false) {
        setStep("admin-otp");
      } else {
        setStep("documents");
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  async function handleVerifyAdminOtp(code: string) {
    try {
      await verifyAdminOtpMutation.mutateAsync({
        application,
        token,
        code,
      });
      setStep("documents");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  async function handleSubmitDocuments(values: FacilityDocumentsValues) {
    try {
      await submitDocumentsMutation.mutateAsync({
        application,
        token,
        country: values.country.trim(),
        state: values.state.trim(),
        city: values.city.trim(),
        street: values.street.trim(),
        documents: values.files,
      });
      setDocuments(values);
      setCompleted(true);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  const leave = () => void navigate({ to: "/" });

  if (alreadySent) {
    return (
      <div className="flex flex-col gap-6">
        <AuthNotice icon={<CheckCircleIcon />} title="Already submitted">
          <p className="type-body-sm-regular text-muted-foreground">
            This application has its documents and is being reviewed. We’ll email the administrator
            once it’s approved.
          </p>
        </AuthNotice>
        <Button asChild variant="outline" className="h-12 w-full bg-card">
          <Link to="/">Back to home</Link>
        </Button>
      </div>
    );
  }

  if (linkError) {
    return (
      <div className="flex flex-col gap-6">
        <AuthNotice icon={<WarningCircleIcon />} tone="error" title="Verification failed">
          <p className="type-body-sm-regular text-muted-foreground">{linkError}</p>
        </AuthNotice>
        <Button asChild variant="outline" className="h-12 w-full bg-card">
          <Link to="/">Back to home</Link>
        </Button>
      </div>
    );
  }

  if (step === "documents") {
    return (
      <>
        <FacilityDocumentsForm
          step={2}
          totalSteps={TOTAL_STEPS}
          defaultValues={documents}
          onContinue={handleSubmitDocuments}
        />
        <SuccessDialog
          open={completed}
          onOpenChange={(open) => !open && leave()}
          title="Application Submitted!"
          description={`${appInfo?.name ?? "Your facility"} has completed verification. Our team will review your documents and email ${admin?.firstName ?? "your administrator"} at ${admin?.email ?? "their email"} once approved.`}
          primaryAction={{ label: "Done", onClick: leave }}
        />
      </>
    );
  }

  if (step === "admin-otp" && admin) {
    return (
      <VerifyCodeForm
        sentTo={admin.email}
        step={1}
        totalSteps={TOTAL_STEPS}
        title="Verify admin email"
        login={null}
        onEdit={() => setStep("admin")}
        onVerified={handleVerifyAdminOtp}
        onResend={async () => {
          await sendAdminDetails(admin);
        }}
      />
    );
  }

  return (
    <AdminDetailsForm
      step={1}
      totalSteps={TOTAL_STEPS}
      facilityType={facilityType}
      defaultValues={admin}
      submitLabel="Continue"
      onRegister={saveAdminDetails}
    />
  );
}
