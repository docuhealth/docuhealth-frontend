import {
  LockSimpleIcon,
  ShareNetworkIcon,
  ShieldCheckIcon,
  UserMinusIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import { toast } from "sonner";
import { FormDialog, FormDialogBody, FormDialogHeader } from "@/components/dashboard/form-dialog";
import { PasswordGroupInput } from "@/components/password-group-input";
import { RequiredMark } from "@/components/required-mark";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon } from "@/components/ui/input-group";
import { useDeleteAccount } from "@/features/patient/api/account";
import { RecordList } from "@/features/patient/components/patient-ui";
import { SettingRow } from "@/features/patient/components/setting-row";
import { WideDialogFooter } from "@/features/patient/components/wide-dialog-footer";
import { useLogOut } from "@/hooks/use-log-out";
import { getErrorMessage } from "@/lib/api";

/**
 * "Delete account": what happens, the password and "I understand", then
 * `DELETE /api/patients/delete` and back to log in. TODO(api): the endpoint takes no password, so
 * it isn't checked.
 */
export function DeleteAccountDialog({ onClose }: { onClose: () => void }) {
  const remove = useDeleteAccount();
  const logOut = useLogOut();
  const [password, setPassword] = useState("");
  const [understood, setUnderstood] = useState(false);

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()}>
      <FormDialogHeader
        title="Delete account"
        description="Deleting your account closes the MyDocuHealth app for you. Here’s what happens:"
      />
      <FormDialogBody>
        <RecordList label="What happens">
          <SettingRow
            wrap
            tone="error"
            icon={<UserMinusIcon />}
            title="Your app account is closed"
            detail="You’ll be logged out everywhere and can’t sign in with this HIN and password again."
          />
          <SettingRow
            wrap
            icon={<ShieldCheckIcon />}
            title="Your health record stays"
            detail="Facilities must keep your record by law. It stays linked to your HIN."
          />
          <SettingRow
            wrap
            icon={<UsersIcon />}
            title="Family and proxy access ends"
            detail="People you gave access lose it, and you lose access to your dependants’ records."
          />
          <SettingRow
            wrap
            icon={<ShareNetworkIcon />}
            title="Active shares are cancelled"
            detail="Any links or codes you’ve shared stop working straight away."
          />
        </RecordList>
        <Field>
          <FieldLabel htmlFor="delete-password" className="gap-1">
            Enter your password to confirm <RequiredMark />
          </FieldLabel>
          <InputGroup className="bg-card">
            <InputGroupAddon>
              <LockSimpleIcon aria-hidden />
            </InputGroupAddon>
            <PasswordGroupInput
              id="delete-password"
              autoComplete="current-password"
              placeholder="Enter password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </InputGroup>
        </Field>
        <FieldLabel htmlFor="delete-understood" className="gap-3 font-normal">
          <Checkbox
            id="delete-understood"
            checked={understood}
            onCheckedChange={(checked) => setUnderstood(checked === true)}
          />
          <span className="type-body-sm-regular text-fg-body">
            I understand this can’t be undone
          </span>
        </FieldLabel>
      </FormDialogBody>
      <WideDialogFooter>
        <Button
          type="button"
          disabled={!password || !understood}
          loading={remove.isPending}
          onClick={() =>
            remove.mutate(undefined, {
              onSuccess: () => {
                toast.success("Your account is deleted.");
                void logOut();
              },
              onError: (error) => toast.error(getErrorMessage(error)),
            })
          }
          className="bg-error-500 type-heading-sm text-white hover:bg-error-700"
        >
          Delete my account
        </Button>
      </WideDialogFooter>
    </FormDialog>
  );
}
