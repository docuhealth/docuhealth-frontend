import {
  CalendarXIcon,
  CreditCardIcon,
  LockSimpleIcon,
  ShareNetworkIcon,
  ShieldCheckIcon,
  UserMinusIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { FormDialog, FormDialogBody, FormDialogHeader } from "@/components/dashboard/form-dialog";
import { PasswordGroupInput } from "@/components/password-group-input";
import { RequiredMark } from "@/components/required-mark";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon } from "@/components/ui/input-group";
import { useDeleteAccount } from "@/features/patient/api/account";
import { currentSubscriptionQuery } from "@/features/patient/api/subscription";
import { RecordList } from "@/features/patient/components/patient-ui";
import { SettingRow } from "@/features/patient/components/setting-row";
import { WideDialogFooter } from "@/features/patient/components/wide-dialog-footer";
import { useLogOut } from "@/hooks/use-log-out";
import { errorCode, fieldErrorMessage, getErrorMessage } from "@/lib/api";
import { SUPPORT_EMAIL } from "@/lib/support";

/**
 * "Delete account": what happens (to their plan too, if one would renew), the password and "I
 * understand", then `DELETE /api/patients/delete` and back to log in. A wrong password shows on
 * its field; any other refusal (the only guardian of a dependant, a plan that couldn't be
 * stopped) above the button.
 */
export function DeleteAccountDialog({ onClose }: { onClose: () => void }) {
  const remove = useDeleteAccount();
  const logOut = useLogOut();
  const [password, setPassword] = useState("");
  const [understood, setUnderstood] = useState(false);
  const wrongPassword = fieldErrorMessage(remove.error, "password");
  const plan = useQuery(currentSubscriptionQuery());
  // It couldn't be read, so they may have one.
  const planUnknown = plan.isError && plan.data === undefined;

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
            title="Your account is closed for good"
            detail="You can’t sign in again, reopen it, or sign up again with the same details."
          />
          {(plan.data?.canCancel || planUnknown) && (
            <SettingRow
              wrap
              icon={<CreditCardIcon />}
              title="Your plan stops renewing"
              detail={
                planUnknown
                  ? "If you have a paid plan, it ends and isn’t refunded."
                  : "You won’t be charged again, and there’s no refund for the time left."
              }
            />
          )}
          <SettingRow
            wrap
            icon={<CalendarXIcon />}
            title="Appointments are cancelled"
            detail="Upcoming ones are cancelled, and the facilities see that you closed your account."
          />
          <SettingRow
            wrap
            icon={<UsersIcon />}
            title="Family and proxy access ends"
            detail="People who act for you lose access, and you lose access to anyone you act for."
          />
          <SettingRow
            wrap
            icon={<ShareNetworkIcon />}
            title="Your record shares stop"
            detail="Staff you shared your record with can no longer open it."
          />
          <SettingRow
            wrap
            icon={<ShieldCheckIcon />}
            title="Your health record stays"
            detail="Your HIN and medical records stay with your facilities."
          />
        </RecordList>
        <Field data-invalid={!!wrongPassword}>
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
              aria-invalid={!!wrongPassword}
              onChange={(event) => {
                setPassword(event.target.value);
                if (remove.isError) remove.reset();
              }}
            />
          </InputGroup>
          <FieldError errors={[wrongPassword ? { message: wrongPassword } : undefined]} />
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
        {remove.isError && !wrongPassword && (
          <p role="alert" className="type-body-sm-regular text-error-700">
            {getErrorMessage(remove.error)}
            {errorCode(remove.error) === "sole_guardian" && (
              <>
                {" "}
                <a href={`mailto:${SUPPORT_EMAIL}`} className="underline">
                  Email support
                </a>
              </>
            )}
          </p>
        )}
      </FormDialogBody>
      <WideDialogFooter>
        <Button
          type="button"
          disabled={!password || !understood}
          loading={remove.isPending}
          onClick={() =>
            remove.mutate(password, {
              onSuccess: () => {
                toast.success("Your account is deleted.");
                void logOut();
              },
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
