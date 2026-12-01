import { Button } from "@/components/ui/button";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { Activity } from "@/features/patient/api/pending-settings";
import { DetailRows, SectionLabel } from "@/features/patient/components/patient-ui";
import { Tag } from "@/features/patient/components/tag";
import { activityTitle, signInDetails, whenLabel } from "@/features/patient/lib/settings";

/** A sign-in's details and "Was this you?": it was, or secure the account. */
export function SignInDetailsStep({
  activity,
  confirming,
  onConfirm,
  onSecure,
}: {
  activity: Activity;
  confirming: boolean;
  onConfirm: () => void;
  onSecure: () => void;
}) {
  const device = activity.signIn?.device ?? "device";
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-6">
      <header className="flex items-start justify-between gap-3 rounded-xl border bg-card p-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <DialogTitle className="type-body-sm-tight-semibold text-fg-heading">
            {activityTitle(activity)}
          </DialogTitle>
          <DialogDescription className="type-caption text-fg-caption">
            {[whenLabel(activity.at), activity.signIn?.location].filter(Boolean).join(" · ")}
          </DialogDescription>
        </div>
        {activity.isNew && <Tag tone="warning">New</Tag>}
      </header>

      <section aria-label="Details" className="flex flex-col gap-2">
        <SectionLabel>Details</SectionLabel>
        <DetailRows rows={signInDetails(activity)} />
      </section>

      <section
        aria-label="Was this you?"
        className="flex flex-col gap-1 rounded-xl border border-warning-300 bg-warning-100 p-4"
      >
        <p className="type-body-sm-medium text-warning-700">Was this you?</p>
        <p className="type-caption text-fg-body">
          If you don’t recognise this sign-in, secure your account. We’ll sign out the {device} and
          ask you to set a new password.
        </p>
      </section>

      <div className="flex flex-col gap-3 *:h-11 *:w-full">
        <Button type="button" loading={confirming} onClick={onConfirm} className="type-heading-sm">
          Yes, it was me
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={onSecure}
          className="border-error-500 type-heading-sm text-error-500 hover:bg-error-100 hover:text-error-700"
        >
          No, secure my account
        </Button>
      </div>
    </div>
  );
}
