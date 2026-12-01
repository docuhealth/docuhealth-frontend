import { InfoIcon, XCircleIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { proxiesQuery } from "@/features/patient/api/family";
import { revokedFacilitiesQuery } from "@/features/patient/api/pending-sharing";
import { PageHeading } from "@/features/patient/components/page-heading";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { RecordList } from "@/features/patient/components/patient-ui";
import { SharePersonRow } from "@/features/patient/components/share-person-row";
import { revokedPermissions } from "@/features/patient/lib/sharing";
import { formatDay } from "@/lib/format";

/**
 * "Revoked permissions": facility access the patient switched off and the proxies they ended.
 * The proxies are the real `GET /api/patients/proxies`; TODO(api): revoked facility access comes
 * from `pending-sharing.ts`.
 */
export function RevokedPermissionsPage() {
  const facilities = useQuery(revokedFacilitiesQuery());
  const proxies = useQuery(proxiesQuery());
  const loading = (!facilities.data && !facilities.isError) || (!proxies.data && !proxies.isError);
  const revoked = revokedPermissions(facilities.data ?? [], proxies.data ?? []);

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Revoked permissions"
        back={{
          to: "/patient/sharing/$tab",
          params: { tab: "privacy" },
          label: "Back to Privacy & consent",
        }}
      />
      {loading ? (
        <ListSkeleton />
      ) : revoked.length === 0 ? (
        <PatientEmpty
          icon={<XCircleIcon />}
          title="No permissions to revoke"
          description="Any active permissions you’ve granted will appear here."
        />
      ) : (
        <>
          <div className="flex items-center gap-3 rounded-xl bg-brand-50 px-4 py-3">
            <span className="grid size-9 shrink-0 place-content-center rounded-md bg-card text-primary">
              <InfoIcon aria-hidden className="size-5" />
            </span>
            <p className="flex flex-col">
              <span className="type-body-sm-medium text-fg-heading">
                Revoking stops future access
              </span>
              <span className="type-caption text-fg-body">
                It never deletes records hospitals must keep by law.
              </span>
            </p>
          </div>
          <RecordList label="Revoked permissions">
            {revoked.map((permission) => (
              <SharePersonRow
                key={permission.id}
                name={permission.name}
                photoUrl={permission.photoUrl}
                detail={permission.detail}
                when={`Revoked ${formatDay(new Date(permission.revokedAt))}`}
                tag={{ tone: "error", label: "Revoked" }}
              />
            ))}
          </RecordList>
          <p className="text-center type-caption text-fg-caption">
            To give access again, share your record or add them as a proxy.
          </p>
        </>
      )}
    </div>
  );
}
