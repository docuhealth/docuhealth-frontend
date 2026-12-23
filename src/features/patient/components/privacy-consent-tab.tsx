import { BuildingsIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { proxiesQuery } from "@/features/patient/api/family";
import {
  facilityAccessQuery,
  revokedFacilitiesQuery,
} from "@/features/patient/api/pending-sharing";
import { shareSummaryQuery } from "@/features/patient/api/sharing";
import { FacilityAccessList } from "@/features/patient/components/facility-access-list";
import { GuardianAccessCard } from "@/features/patient/components/guardian-access-card";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { SectionLabel } from "@/features/patient/components/patient-ui";
import { SharingPermissions } from "@/features/patient/components/sharing-permissions";
import { liveGrants } from "@/features/patient/lib/family";
import { useLifeStage } from "@/features/patient/lib/use-life-stage";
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
 * "Privacy & consent": the facilities that can see the record (switch one off to revoke it), the
 * parent of someone who just turned 18, and
 * the way to the patient's shares, proxies, access history and revoked permissions. The proxies
 * and the shares' counts and last access are real; TODO(api): the facilities and revoked access
 * come from `pending-sharing.ts`.
 */
export function PrivacyConsentTab() {
  const facilities = loaded(useQuery(facilityAccessQuery()));
  const summary = useQuery(shareSummaryQuery());
  const revoked = loaded(useQuery(revokedFacilitiesQuery()));
  const proxies = loaded(useQuery(proxiesQuery()));
  const guardian = useLifeStage()?.guardian;
  // Counts as of when the tab opened.
  const [now] = useState(() => new Date());

  return (
    <div className="flex flex-col gap-6">
      <p className="type-body-sm-regular text-fg-body">
        You decide who can see your record. Revoking stops future access. It never deletes records
        hospitals must keep by law.
      </p>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <section aria-label="Your care team" className="flex flex-col gap-2">
            <SectionLabel>Your care team</SectionLabel>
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
          {guardian?.accessEndedAt && (
            <section aria-label="Family" className="flex flex-col gap-2">
              <SectionLabel>Family</SectionLabel>
              <GuardianAccessCard
                guardian={guardian}
                grant={
                  liveGrants(proxies ?? [], now).find(
                    (grant) => grant.proxy.hin === guardian.hin,
                  ) ?? null
                }
                now={now}
              />
            </section>
          )}
        </div>
        <section aria-label="Sharing and permissions" className="flex flex-col gap-2">
          <SectionLabel>Sharing & permissions</SectionLabel>
          <SharingPermissions
            shares={summary.data ? sharesSummary(summary.data) : summary.isError ? "—" : null}
            proxies={proxies ? proxiesLine(actingProxies(proxies, now)) : null}
            history={
              summary.data
                ? lastViewedLine(summary.data.lastAccessedAt)
                : summary.isError
                  ? "—"
                  : null
            }
            revoked={
              revoked && proxies ? `${revokedPermissions(revoked, proxies).length} revoked` : null
            }
          />
        </section>
      </div>
    </div>
  );
}
