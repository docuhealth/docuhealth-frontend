import { BellIcon, UserIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { Button } from "@/components/ui/button";
import {
  POWERS,
  type Power,
  type ProxyGrant,
  proxiesQuery,
  useUpdateProxy,
} from "@/features/patient/api/family";
import { FamilyDetailsDialog } from "@/features/patient/components/family-details-dialog";
import { FamilyProfileCard } from "@/features/patient/components/family-profile-card";
import { PageHeading } from "@/features/patient/components/page-heading";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { SectionLabel } from "@/features/patient/components/patient-ui";
import { ProxyDurationChips } from "@/features/patient/components/proxy-duration-chips";
import { ProxyPowerSwitches } from "@/features/patient/components/proxy-power-switches";
import { ProxyRemoveDialog } from "@/features/patient/components/proxy-remove-dialog";
import { accessLine, liveGrants } from "@/features/patient/lib/family";
import { getErrorMessage } from "@/lib/api";
import { formatDay } from "@/lib/format";

const back = { to: "/patient/family" as const, label: "Back to Family & proxy" };

/**
 * A proxy's access: what they may do (switches) and for how long, saving changes (at once: the
 * proxy doesn't accept again), and removing their access.
 */
export function ProxyAccessPage({ proxyId }: { proxyId: string }) {
  const navigate = useNavigate();
  const { data, isError } = useQuery(proxiesQuery());
  const [now] = useState(() => new Date());
  // Held here, not in the access view: once removed the grant leaves the list, and the
  // "Proxy removed!" step must outlive it.
  const [removing, setRemoving] = useState<ProxyGrant | null>(null);
  const grant = data && liveGrants(data, now).find((candidate) => candidate.id === proxyId);
  const removeDialog = removing && (
    <ProxyRemoveDialog
      grant={removing}
      onClose={() => setRemoving(null)}
      onRemoved={() => void navigate({ to: "/patient/family" })}
    />
  );

  // The dialog keeps its place whatever the page shows, so it isn't remounted (and reset) when
  // the removed grant leaves the list.
  return (
    <>
      {!data && !isError ? (
        <div className="flex flex-col gap-6">
          <PageHeading title="Proxy access" back={back} />
          <ListSkeleton />
        </div>
      ) : !grant ? (
        <div className="flex flex-col gap-6">
          <PageHeading title="Proxy access" back={back} />
          <PatientEmpty
            icon={<UserIcon />}
            title="Proxy not found"
            description="Their access may have ended, or the request expired."
          />
        </div>
      ) : (
        // Remounts when the saved access changes, so the switches and chips start from it.
        <ProxyAccess
          key={`${grant.powers.join()}:${grant.durationDays}`}
          grant={grant}
          now={now}
          onRemove={() => setRemoving(grant)}
        />
      )}
      {removeDialog}
    </>
  );
}

function ProxyAccess({
  grant,
  now,
  onRemove,
}: {
  grant: ProxyGrant;
  now: Date;
  onRemove: () => void;
}) {
  const save = useUpdateProxy();
  const [powers, setPowers] = useState<Power[]>(grant.powers);
  const [durationDays, setDurationDays] = useState(grant.durationDays);
  const [showDetails, setShowDetails] = useState(false);
  const first = grant.proxy.firstName;
  const powersChanged =
    powers.length !== grant.powers.length || powers.some((power) => !grant.powers.includes(power));
  const lengthChanged = durationDays !== grant.durationDays;
  const pending = grant.status === "pending";

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title={`${first}’s access`} back={back} />
      <FamilyProfileCard
        name={grant.proxy.name}
        detail={[
          grant.relationship,
          `${pending ? "Asked" : "Added"} ${formatDay(new Date(grant.createdAt))}`,
        ]
          .filter(Boolean)
          .join(" · ")}
        onOpen={() => setShowDetails(true)}
      />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <section className="flex flex-col gap-2">
          <SectionLabel>What can {first} do?</SectionLabel>
          <ProxyPowerSwitches
            powers={POWERS}
            value={powers}
            onChange={setPowers}
            wording="detail"
          />
          <div className="mt-4">
            <ProxyDurationChips
              value={durationDays}
              onChange={setDurationDays}
              now={now}
              from={grant.acceptedAt ? new Date(grant.acceptedAt) : null}
            />
          </div>
        </section>
        <div className="flex flex-col gap-3 lg:mt-6">
          <p className="flex items-center gap-2 rounded-lg bg-warning-100 px-4 py-2.5 type-caption text-warning-700">
            <BellIcon className="size-4 shrink-0" aria-hidden />
            You’ll get a security alert whenever proxy access changes.
          </p>
          <Button
            type="button"
            className="h-11 w-full type-heading-sm"
            disabled={(!powersChanged && !lengthChanged) || powers.length === 0}
            loading={save.isPending}
            onClick={() =>
              save.mutate(
                {
                  id: grant.id,
                  powers: powersChanged ? powers : undefined,
                  durationDays: lengthChanged ? durationDays : undefined,
                },
                {
                  onSuccess: () => toast.success(`${first}’s access is updated`),
                  onError: (error) => toast.error(getErrorMessage(error)),
                },
              )
            }
          >
            Save changes
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full border-error-500 type-heading-sm text-error-500 hover:bg-error-100 hover:text-error-500"
            onClick={onRemove}
          >
            Remove access
          </Button>
        </div>
      </div>

      {showDetails && (
        <FamilyDetailsDialog
          title={grant.proxy.name}
          description="Your proxy’s details."
          rows={[
            ["HIN", grant.proxy.hin],
            ["What they are to you", grant.relationship || null],
            ["Status", pending ? "Waiting for them to accept" : "Active"],
            [pending ? "Asked" : "Added", formatDay(new Date(grant.createdAt))],
            ["Access", accessLine(grant, now)],
          ]}
          onClose={() => setShowDetails(false)}
        />
      )}
    </div>
  );
}
