import { PlusIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { Navigate, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { Button } from "@/components/ui/button";
import {
  dependantsQuery,
  heldProxiesQuery,
  type ProxyGrant,
  proxiesQuery,
} from "@/features/patient/api/family";
import { dependantExtrasQuery, formerDependantsQuery } from "@/features/patient/api/pending-family";
import { AddDependantDialog } from "@/features/patient/components/add-dependant-dialog";
import { AddProxyDialog } from "@/features/patient/components/add-proxy-dialog";
import { FamilyEmpty } from "@/features/patient/components/family-empty";
import { FamilyPersonRow } from "@/features/patient/components/family-person-row";
import { FamilyPlaceholderCard } from "@/features/patient/components/family-placeholder-card";
import { PageHeading } from "@/features/patient/components/page-heading";
import { RecordList, SectionLabel } from "@/features/patient/components/patient-ui";
import { ProxyReviewDialog } from "@/features/patient/components/proxy-review-dialog";
import { Tag } from "@/features/patient/components/tag";
import {
  ageShort,
  familySubtitle,
  grantFrom,
  grantLine,
  heldGrantLine,
  liveGrants,
} from "@/features/patient/lib/family";
import { plural } from "@/lib/format";
import { ownLoginFor } from "@/lib/own-login";

/**
 * Family & proxy: the patient's dependants and the proxies they've asked to help them (left),
 * and the people who've made them their proxy (right), with both ways to add someone.
 * `openGrant` (from a grant's notification) opens that grant once the lists load: one the
 * patient holds in its dialog, one they gave on its access page. An ended one just shows the page.
 */
export function FamilyPage({ openGrant }: { openGrant?: string }) {
  const navigate = useNavigate();
  const dependants = useQuery(dependantsQuery());
  const proxies = useQuery(proxiesQuery());
  const held = useQuery(heldProxiesQuery());
  // TODO(api): photos and due vaccines are pending data (api/pending-family.ts).
  const extras = useQuery(dependantExtrasQuery()).data ?? [];
  const formerList = useQuery(formerDependantsQuery()).data ?? [];
  const [adding, setAdding] = useState<"dependant" | "proxy" | null>(null);
  const [reviewing, setReviewing] = useState<ProxyGrant | null>(null);
  const [now] = useState(() => new Date());

  // A list that failed to load counts as empty, so the rest of the page still shows.
  const dependantList = dependants.data ?? (dependants.isError ? [] : undefined);
  const proxyList = proxies.data ?? (proxies.isError ? [] : undefined);
  const heldList = held.data ?? (held.isError ? [] : undefined);
  const loading = !dependantList || !proxyList || !heldList;
  const given = proxyList ? liveGrants(proxyList, now) : [];
  // Someone who was their dependant stays under Dependents, whatever they share since.
  const helping = (heldList ? liveGrants(heldList, now) : []).filter(
    (grant) => !formerList.some((person) => person.hin === grant.patient.hin),
  );
  const nobody =
    !loading && !dependantList.length && !formerList.length && !given.length && !helping.length;

  // The grant a notification asked to open, while it's still live (and until it's closed).
  const linkedHeld = openGrant ? helping.find((grant) => grant.id === openGrant) : undefined;
  const linkedGiven = !!openGrant && given.some((grant) => grant.id === openGrant);
  const showing = reviewing ?? linkedHeld ?? null;
  const closeReview = () => {
    setReviewing(null);
    if (openGrant) void navigate({ to: "/patient/family", search: {}, replace: true });
  };

  const addDependant = () => setAdding("dependant");
  const addProxy = () => setAdding("proxy");

  if (linkedGiven) {
    return (
      <Navigate to="/patient/family/proxies/$proxyId" params={{ proxyId: openGrant }} replace />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Family & proxy"
        subtitle={loading ? null : familySubtitle(dependantList.length + formerList.length, given)}
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="type-body-sm-regular text-fg-body">
          Manage care for your dependents, or let someone you trust help with yours. Access is never
          unlimited by default.
        </p>
        <div className="flex shrink-0 gap-3 *:flex-1 sm:*:flex-none">
          <Button
            variant="outline"
            onClick={addDependant}
            className="h-10 px-4 type-body-sm-medium text-primary"
          >
            <PlusIcon data-icon="inline-start" />
            Add a dependent
          </Button>
          <Button onClick={addProxy} className="h-10 px-4 type-body-sm-medium">
            <PlusIcon data-icon="inline-start" />
            Add a proxy
          </Button>
        </div>
      </div>

      {loading ? (
        <ListSkeleton />
      ) : nobody ? (
        <FamilyEmpty onAddDependant={addDependant} onAddProxy={addProxy} />
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-6">
            <section className="flex flex-col gap-2">
              <SectionLabel>Dependent</SectionLabel>
              {dependantList.length || formerList.length ? (
                <RecordList label="Dependents">
                  {dependantList.map((dependant) => {
                    const extra = extras.find((each) => each.hin === dependant.hin);
                    const due = extra?.vaccinesDue.length ?? 0;
                    const ownLogin = ownLoginFor(dependant.dob, now);
                    return (
                      <FamilyPersonRow
                        key={dependant.hin}
                        name={dependant.name}
                        photoUrl={extra?.photoUrl}
                        detail={`${ageShort(dependant.dob, now)} · HIN ${dependant.hin}`}
                        status={
                          extra?.hasOwnLogin ? (
                            <Tag tone="success">Adolescent</Tag>
                          ) : ownLogin ? (
                            <Tag tone="info">{ownLogin.change}</Tag>
                          ) : due > 0 ? (
                            <Tag tone="warning">{plural(due, "vaccine")} due</Tag>
                          ) : null
                        }
                        to="/patient/family/dependants/$hin"
                        params={{ hin: dependant.hin }}
                      />
                    );
                  })}
                  {formerList.map((person) => (
                    <FamilyPersonRow
                      key={person.hin}
                      name={person.name}
                      photoUrl={person.photoUrl}
                      detail={`${ageShort(person.dob, now)} · HIN ${person.hin}`}
                      status={
                        grantFrom(heldList, person.hin, now) ? (
                          <Tag tone="info">Limited access</Tag>
                        ) : (
                          <Tag tone="neutral">Access ended</Tag>
                        )
                      }
                      to="/patient/family/dependants/$hin"
                      params={{ hin: person.hin }}
                    />
                  ))}
                </RecordList>
              ) : (
                <FamilyPlaceholderCard
                  title="Add a child"
                  description="Manage their records, visits and vaccines."
                  onAdd={addDependant}
                />
              )}
            </section>
            <section className="flex flex-col gap-2">
              <SectionLabel>Proxy</SectionLabel>
              {given.length ? (
                <RecordList label="Proxies">
                  {given.map((grant) => (
                    <FamilyPersonRow
                      key={grant.id}
                      name={grant.proxy.name}
                      detail={grantLine(grant)}
                      status={
                        grant.status === "pending" ? (
                          <Tag tone="warning">Pending</Tag>
                        ) : (
                          <Tag tone="success">Active</Tag>
                        )
                      }
                      to="/patient/family/proxies/$proxyId"
                      params={{ proxyId: grant.id }}
                    />
                  ))}
                </RecordList>
              ) : (
                <FamilyPlaceholderCard
                  title="Add someone you trust"
                  description="They can view, book or pay for you."
                  onAdd={addProxy}
                />
              )}
            </section>
          </div>
          <section className="flex flex-col gap-2">
            <SectionLabel>People you help</SectionLabel>
            {helping.length ? (
              <RecordList label="People you help">
                {helping.map((grant) => (
                  <FamilyPersonRow
                    key={grant.id}
                    name={grant.grantedBy.name}
                    detail={heldGrantLine(grant)}
                    status={grant.status === "pending" ? <Tag tone="brand">Request</Tag> : null}
                    onOpen={() => setReviewing(grant)}
                  />
                ))}
              </RecordList>
            ) : (
              <FamilyPlaceholderCard
                title="No one yet"
                description="When someone adds you as their proxy, they’ll appear here. You’ll only have the access they choose to give you."
              />
            )}
          </section>
        </div>
      )}

      <AddDependantDialog
        open={adding === "dependant"}
        onOpenChange={(open) => setAdding(open ? "dependant" : null)}
      />
      <AddProxyDialog
        open={adding === "proxy"}
        onOpenChange={(open) => setAdding(open ? "proxy" : null)}
      />
      {showing && <ProxyReviewDialog grant={showing} onClose={closeReview} />}
    </div>
  );
}
