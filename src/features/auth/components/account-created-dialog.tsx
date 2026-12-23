import { CopyHinButton } from "@/components/copy-hin-button";
import { SuccessDialog } from "@/components/success-dialog";

/**
 * Shown once an account is made, with what to do next; its button (`actionLabel`) goes there. Only
 * the button closes it, so the HIN can't be lost to a stray click.
 */
export function AccountCreatedDialog({
  open,
  hin,
  title = "Account created!",
  description,
  actionLabel = "Log in",
  onDone,
}: {
  open: boolean;
  hin: string;
  title?: string;
  description: string;
  actionLabel?: string;
  onDone: () => void;
}) {
  return (
    <SuccessDialog
      open={open}
      dismissible={false}
      title={title}
      description={description}
      primaryAction={{ label: actionLabel, onClick: onDone }}
    >
      <div className="rounded-md border border-info-100 bg-info-100/40 px-3 py-2.5 text-left">
        <p className="flex items-center gap-1 type-heading-sm-regular text-fg-heading">
          Your HIN: <strong className="text-primary">{hin}</strong>
          <CopyHinButton
            hin={hin}
            failureMessage="Couldn’t copy. Please write your HIN down instead."
          />
        </p>
        <p className="mt-1 type-caption-tight text-muted-foreground">
          Please write down your HIN and keep it confidential.
        </p>
      </div>
    </SuccessDialog>
  );
}
