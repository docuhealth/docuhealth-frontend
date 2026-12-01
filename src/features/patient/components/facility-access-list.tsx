import { BuildingsIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { type FacilityAccess, useSetFacilityAccess } from "@/features/patient/api/pending-sharing";
import { FacilityRevokeDialog } from "@/features/patient/components/facility-revoke-dialog";
import { facilityAccessLine, facilityLabel } from "@/features/patient/lib/sharing";
import { getErrorMessage } from "@/lib/api";

/**
 * "Facilities with access": each facility that treated the patient, with a switch for whether it
 * can see the record. Turning one off asks first. TODO(api): see `pending-sharing.ts`.
 */
export function FacilityAccessList({ facilities }: { facilities: FacilityAccess[] }) {
  const change = useSetFacilityAccess();
  const [revoking, setRevoking] = useState<FacilityAccess | null>(null);

  const save = (facility: FacilityAccess, hasAccess: boolean) =>
    change.mutate(
      { id: facility.id, hasAccess },
      {
        onSuccess: () => {
          setRevoking(null);
          toast.success(
            hasAccess
              ? `${facilityLabel(facility)} can see your record again.`
              : `${facilityLabel(facility)} can no longer see your record.`,
          );
        },
        onError: (error) => {
          setRevoking(null);
          toast.error(getErrorMessage(error));
        },
      },
    );

  return (
    <>
      <ul
        aria-label="Facilities with access"
        className="flex flex-col divide-y rounded-xl border bg-card"
      >
        {facilities.map((facility) => {
          const id = `facility-access-${facility.id}`;
          const line = facilityAccessLine(facility);
          // While a change saves, show where it's going.
          const saving = change.isPending && change.variables.id === facility.id;
          return (
            <li key={facility.id} className="flex items-center gap-3 px-4 py-3">
              <span className="grid size-9 shrink-0 place-content-center rounded-md bg-surface text-fg-body">
                <BuildingsIcon aria-hidden className="size-5" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <label htmlFor={id} className="truncate type-body-sm-medium text-fg-heading">
                  {facilityLabel(facility)}
                </label>
                {line && <span className="truncate type-caption text-fg-caption">{line}</span>}
              </span>
              <Switch
                id={id}
                checked={saving ? change.variables.hasAccess : facility.hasAccess}
                disabled={change.isPending}
                onCheckedChange={(checked) =>
                  checked ? save(facility, true) : setRevoking(facility)
                }
              />
            </li>
          );
        })}
      </ul>
      {revoking && (
        <FacilityRevokeDialog
          name={facilityLabel(revoking)}
          pending={change.isPending}
          onConfirm={() => save(revoking, false)}
          onClose={() => setRevoking(null)}
        />
      )}
    </>
  );
}
