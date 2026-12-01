import { toast } from "sonner";
import { FormDialog } from "@/components/dashboard/form-dialog";
import { useChangePassword } from "@/features/patient/api/account";
import { PasswordForm } from "@/features/patient/components/password-form";
import { getErrorMessage } from "@/lib/api";

/** "Change password" (`PATCH /api/auth/password`). */
export function ChangePasswordDialog({ onClose }: { onClose: () => void }) {
  const change = useChangePassword();
  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()}>
      <PasswordForm
        title="Change password"
        description="Enter your current password, then choose a new one."
        submitLabel="Save password"
        pending={change.isPending}
        onSubmit={(values) =>
          change.mutate(values, {
            onSuccess: () => {
              toast.success("Your password is changed.");
              onClose();
            },
            onError: (error) => toast.error(getErrorMessage(error)),
          })
        }
      />
    </FormDialog>
  );
}
