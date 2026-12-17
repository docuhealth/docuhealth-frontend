import { CameraIcon, CheckCircleIcon, TrashIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { CardSkeleton } from "@/components/dashboard/skeletons";
import { PersonAvatar } from "@/components/dashboard/person-avatar";
import { Button } from "@/components/ui/button";
import { accountProfileQuery, noProfile } from "@/features/patient/api/pending-settings";
import { AccountRow } from "@/features/patient/components/account-row";
import { ChangePasswordDialog } from "@/features/patient/components/change-password-dialog";
import { ChangePictureDialog } from "@/features/patient/components/change-picture-dialog";
import { ChangeContactDialog } from "@/features/patient/components/change-contact-dialog";
import { DeleteAccountDialog } from "@/features/patient/components/delete-account-dialog";
import { EditDetailsDialog } from "@/features/patient/components/edit-details-dialog";
import { LogOutDialog } from "@/features/patient/components/log-out-dialog";
import {
  addressLine,
  formatBirthDate,
  genderLabels,
  maskedNin,
} from "@/features/patient/lib/settings";
import { usePatient } from "@/features/patient/lib/use-patient";
import { useAuthStore } from "@/stores/auth-store";

type AccountDialog = "picture" | "details" | "phone" | "email" | "password" | "logOut" | "delete";

/**
 * Account: the photo, the patient's details (each row opens the dialog that changes it), log out,
 * and delete the account. The name, email and phone come from the session; the NIN, date of
 * birth, sex, address and photo from `accountProfileQuery` (TODO(api): no `GET` for them).
 */
export function SettingsAccountTab() {
  const { name } = usePatient();
  const user = useAuthStore((state) => state.session?.user);
  const { data: profile, isError } = useQuery(accountProfileQuery());
  const [dialog, setDialog] = useState<AccountDialog | null>(null);
  const close = () => setDialog(null);

  if (!profile && !isError) return <CardSkeleton lines={6} />;
  const details = profile ?? noProfile;

  return (
    <section aria-label="Account" className="flex max-w-4xl flex-col gap-4">
      <div className="flex items-start justify-between gap-4">
        <div className="relative">
          <PersonAvatar name={name || "?"} src={details.photoUrl} size="xl" />
          <Button
            type="button"
            size="icon-xs"
            aria-label="Change picture"
            onClick={() => setDialog("picture")}
            className="absolute -right-1 -bottom-1 rounded-full ring-2 ring-background"
          >
            <CameraIcon weight="fill" />
          </Button>
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          aria-label="Delete account"
          onClick={() => setDialog("delete")}
          className="rounded-full border-error-500 text-error-500 hover:bg-error-100 hover:text-error-700"
        >
          <TrashIcon />
        </Button>
      </div>

      <ul aria-label="Your details" className="flex flex-col divide-y">
        <AccountRow label="Fullname" value={name || null} onClick={() => setDialog("details")} />
        <AccountRow
          label="NIN"
          value={
            details.ninLastFour && (
              <>
                {maskedNin(details.ninLastFour)}
                {details.ninVerified && (
                  <CheckCircleIcon aria-label="Verified" className="size-4 text-success-500" />
                )}
              </>
            )
          }
          onClick={() => setDialog("details")}
        />
        <AccountRow
          label="Date of birth"
          value={details.dob && formatBirthDate(details.dob)}
          onClick={() => setDialog("details")}
        />
        <AccountRow
          label="Email address"
          value={
            user?.email ? <ContactValue value={user.email} verified={user.emailVerified} /> : null
          }
          onClick={() => setDialog("email")}
        />
        <AccountRow
          label="Phone number"
          value={
            user?.phone ? <ContactValue value={user.phone} verified={user.phoneVerified} /> : null
          }
          onClick={() => setDialog("phone")}
        />
        <AccountRow
          label="Sex"
          value={details.gender && genderLabels[details.gender]}
          onClick={() => setDialog("details")}
        />
        <AccountRow
          label="Address"
          value={addressLine(details)}
          onClick={() => setDialog("details")}
        />
        <AccountRow
          label="Emergency contact"
          value={
            details.emergencyName &&
            [details.emergencyName, details.emergencyPhone].filter(Boolean).join(" · ")
          }
          onClick={() => setDialog("details")}
        />
        <AccountRow
          label="Password"
          value={<span aria-label="Hidden">••••••••</span>}
          onClick={() => setDialog("password")}
        />
      </ul>

      <Button
        type="button"
        variant="outline"
        onClick={() => setDialog("logOut")}
        className="h-11 w-full border-error-500 type-heading-sm text-error-500 hover:bg-error-100 hover:text-error-700"
      >
        Log out
      </Button>

      {dialog === "picture" && (
        <ChangePictureDialog hasPhoto={!!details.photoUrl} onClose={close} />
      )}
      {dialog === "details" && <EditDetailsDialog name={name} profile={details} onClose={close} />}
      {(dialog === "phone" || dialog === "email") && (
        <ChangeContactDialog
          kind={dialog}
          current={(dialog === "phone" ? user?.phone : user?.email) ?? ""}
          verified={dialog === "phone" ? user?.phoneVerified : user?.emailVerified}
          onClose={close}
        />
      )}
      {dialog === "password" && <ChangePasswordDialog onClose={close} />}
      {dialog === "logOut" && <LogOutDialog onClose={close} />}
      {dialog === "delete" && <DeleteAccountDialog onClose={close} />}
    </section>
  );
}

/** A sign-in phone or email, with "Not verified" when no code has proven it. */
function ContactValue({ value, verified }: { value: string; verified: boolean | undefined }) {
  return (
    <>
      <span className="truncate">{value}</span>
      {verified === false && (
        <span className="shrink-0 rounded-full bg-warning-100 px-2 type-caption-medium text-warning-700">
          Not verified
        </span>
      )}
    </>
  );
}
