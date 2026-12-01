import { BuildingsIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { proxiesQuery } from "@/features/patient/api/family";
import {
  accessHistoryQuery,
  facilityAccessQuery,
  revokedFacilitiesQuery,
  sharesQuery,
} from "@/features/patient/api/pending-sharing";
import { FacilityAccessList } from "@/features/patient/components/facility-access-list";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { SectionLabel } from "@/features/patient/components/patient-ui";
import { SharingPermissions } from "@/features/patient/components/sharing-permissions";
import {
  actingProxies,
  lastViewedLine,
  proxiesLine,
  revokedPermissions,
  sharesSummary,
} from "@/features/patient/lib/sharing";

/** The data once it loads, an empty list if it failed, `undefined` while it loads. */
function loaded<T>(query: { data?: T[]; isError: boolean }) {
  return query.data ?? (query.isError ? [] : undefined);
}

/**
 * "Privacy & consent": the facilities that can see the record (switch one off to revoke it), and
 * the way to the patient's shares, proxies, access history and revoked permissions. The proxies
 * are the real `GET /api/patients/proxies`; TODO(api): the rest comes from `pending-sharing.ts`.
 */
export function PrivacyConsentTab() {
  const facilities = loaded(useQuery(facilityAccessQuery()));
  const shares = loaded(useQuery(sharesQuery()));
  const history = loaded(useQuery(accessHistoryQuery()));
  const revoked = loaded(useQuery(revokedFacilitiesQuery()));
  const proxies = loaded(useQuery(proxiesQuery()));
  // Counts as of when the tab opened.
  const [now] = useState(() => new Date());

  return (
    <div className="flex flex-col gap-6">
      <p className="type-body-sm-regular text-fg-body">
        You decide who can see your record. Revoking stops future access. It never deletes records
        hospitals must keep by law.
      </p>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section aria-label="Facilities with access" className="flex flex-col gap-2">
          <SectionLabel>Facilities with access</SectionLabel>
          {!facilities ? (
            <ListSkeleton />
          ) : facilities.length ? (
            <FacilityAccessList facilities={facilities} />
          ) : (
            <div className="rounded-xl border bg-card">
              <PatientEmpty
                icon={<BuildingsIcon />}
                title="No facilities yet"
                description="Facilities that treat you will show here, and you can choose whether each can see your record."
              />
            </div>
          )}
        </section>
        <section aria-label="Sharing and permissions" className="flex flex-col gap-2">
          <SectionLabel>Sharing & permissions</SectionLabel>
          <SharingPermissions
            shares={shares ? sharesSummary(shares, now) : null}
            proxies={proxies ? proxiesLine(actingProxies(proxies, now)) : null}
            history={history ? lastViewedLine(history) : null}
            revoked={
              revoked && proxies ? `${revokedPermissions(revoked, proxies).length} revoked` : null
            }
          />
        </section>
      </div>
    </div>
  );
}
