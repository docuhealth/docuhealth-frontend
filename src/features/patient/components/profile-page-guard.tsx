import { LockSimpleIcon, HourglassIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { PageHeading } from "@/features/patient/components/page-heading";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { pageAccess, type ViewedState } from "@/features/patient/lib/profiles";

/**
 * Shows the page only when it can show whoever's record is open. A page whose data the API
 * serves for the signed-in patient alone says it isn't available for them yet, and one a proxy
 * wasn't given the power for says it wasn't shared, rather than showing the patient's own records
 * under someone else's name.
 */
export function ProfilePageGuard({
  viewed,
  pathname,
  children,
}: {
  viewed: ViewedState;
  pathname: string;
  children: ReactNode;
}) {
  if (viewed === "self") return children;
  if (viewed === "loading") return <ListSkeleton />;
  const access = pageAccess(pathname, viewed);
  if (access === "show") return children;
  const back = { to: "/patient" as const, label: `Back to ${viewed.firstName}’s record` };
  return (
    <>
      <PageHeading title={`${viewed.firstName}’s record`} back={back} />
      {access === "not-shared" ? (
        <PatientEmpty
          icon={<LockSimpleIcon />}
          title={`${viewed.firstName} hasn’t shared this with you`}
          description={`${viewed.firstName} chooses what you can do as their proxy. They can change it from their Family & proxy settings.`}
        />
      ) : (
        // TODO(api): this page's data is served for the signed-in patient only.
        <PatientEmpty
          icon={<HourglassIcon />}
          title={`Not available for ${viewed.firstName} yet`}
          description={`This part of ${viewed.firstName}’s record can’t be shown here yet. Switch back to your own record to see yours.`}
        />
      )}
    </>
  );
}
