import { WarningCircleIcon } from "@phosphor-icons/react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { SuccessDialog } from "@/components/success-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  useSetFacilityApplicationAdmin,
  useSubmitFacilityApplicationDocuments,
  useVerifyFacilityApplicationAdminCode,
  useVerifyFacilityApplicationEmail,
} from "@/features/auth/api/mutations";
import type { FacilityApplicationProgress } from "@/features/auth/api/schemas";
import { AdminDetailsForm } from "@/features/auth/components/admin-details-form";
import { AuthNotice } from "@/features/auth/components/auth-header";
import {
  type ApplicationOutcome,
  FacilityApplicationOutcome,
} from "@/features/auth/components/facility-application-outcome";
import { FacilityDocumentsForm } from "@/features/auth/components/facility-documents-form";
import { VerifyCodeForm } from "@/features/auth/components/verify-code-form";
import {
  clearProgress,
  loadProgress,
  saveProgress,
  stepOf,
  type VerificationStep,
} from "@/features/auth/lib/facility-verification-progress";
import type {
  AdminDetailsValues,
  FacilityDocumentsValues,
  OrganisationType,
} from "@/features/auth/lib/schemas";
import { getErrorMessage } from "@/lib/api";

const TOTAL_STEPS = 2;

/** Statuses with nothing left to fill in. */
const isOutcome = (status: string): status is ApplicationOutcome =>
  status === "in_review" || status === "approved" || status === "rejected";

/**
 * Opened from the facility verification email link (`/hospital/verify?token=...&application=...`):
 * 1. Confirms the official email token on every load; the reply says where the application is, so
 *    one already sent in shows its outcome instead of the form
 * 2. Captures the primary admin's details (and verifies the admin's email OTP if different from official email)
 * 3. Captures the facility's physical address and licensing documents
 *
 * What was typed is kept for the tab, so a refresh carries on.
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
  const [appInfo, setAppInfo] = useState<FacilityApplicationProgress | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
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
    verifyEmailMutation
      .mutateAsync({ application, token })
      .then((info) => {
        setAppInfo(info);
        setStep(stepOf(info, saved));
      })
      .catch((error: unknown) => setLinkError(getErrorMessage(error)));
  }, [application, token, verifyEmailMutation, saved]);

  useEffect(() => {
    if (!appInfo) return;
    if (completed || isOutcome(appInfo.status)) clearProgress(application);
    else saveProgress(application, { admin, step });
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

  if (!appInfo) {
    return (
      <div className="grid min-h-60 place-content-center text-primary">
        <Spinner className="size-6" />
      </div>
    );
  }

  if (isOutcome(appInfo.status)) {
    return <FacilityApplicationOutcome name={appInfo.name} outcome={appInfo.status} />;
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
          description={`${appInfo.name} has completed verification. Our team will review your documents and email ${admin?.firstName ?? "your administrator"} at ${admin?.email ?? "their email"} once approved.`}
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
