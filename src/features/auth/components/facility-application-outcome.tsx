import { CheckCircleIcon, HourglassIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { AuthNotice } from "@/features/auth/components/auth-header";
import { SUPPORT_EMAIL } from "@/lib/support";

export type ApplicationOutcome = "in_review" | "approved" | "rejected";

const copy = {
  in_review: {
    icon: <HourglassIcon />,
    title: "Waiting for review",
    text: "We have your details and documents, and our team is reviewing them. We’ll email the administrator once it’s approved.",
  },
  approved: {
    icon: <CheckCircleIcon />,
    title: "Application approved",
    text: "Your facility is on DocuHealth. The administrator can log in now.",
  },
  rejected: {
    icon: <WarningCircleIcon />,
    title: "Application not approved",
    text: `This application wasn’t approved. If you have questions, email ${SUPPORT_EMAIL}.`,
  },
} as const;

/** The email link opened after everything was sent in: waiting, approved or not approved. */
export function FacilityApplicationOutcome({
  name,
  outcome,
}: {
  name: string;
  outcome: ApplicationOutcome;
}) {
  const { icon, title, text } = copy[outcome];
  return (
    <div className="flex flex-col gap-6">
      <AuthNotice icon={icon} tone={outcome === "rejected" ? "error" : "brand"} title={title}>
        <p className="type-body-sm-medium text-fg-heading">{name}</p>
        <p className="type-body-sm-regular text-muted-foreground">{text}</p>
      </AuthNotice>
      {outcome === "approved" ? (
        <Button asChild className="h-12 w-full">
          <Link to="/hospital/login">Log in</Link>
        </Button>
      ) : (
        <Button asChild variant="outline" className="h-12 w-full bg-card">
          <Link to="/">Back to home</Link>
        </Button>
      )}
    </div>
  );
}
