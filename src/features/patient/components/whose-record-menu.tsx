import { GearSixIcon, SignOutIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { dependantsQuery, heldProxiesQuery } from "@/features/patient/api/family";
import { dependantExtrasQuery } from "@/features/patient/api/pending-family";
import { ProfileMenuRow } from "@/features/patient/components/profile-menu-row";
import { Tag } from "@/features/patient/components/tag";
import { heldGrantLine } from "@/features/patient/lib/family";
import { activeHeldGrants, dependantLine } from "@/features/patient/lib/profiles";
import { useLifeStage } from "@/features/patient/lib/use-life-stage";
import type { ActiveProfile } from "@/stores/active-profile-store";

/**
 * "Whose record?": the patient, their dependants and the people whose accepted grants let them
 * help, the way to Family & proxy, then Settings and Log out.
 */
export function WhoseRecordMenu({
  name,
  hin,
  current,
  onSwitch,
  onLogOut,
}: {
  name: string;
  hin: string;
  current: ActiveProfile;
  onSwitch: (profile: ActiveProfile) => void;
  onLogOut: () => void;
}) {
  const dependants = useQuery(dependantsQuery()).data ?? [];
  const held = useQuery(heldProxiesQuery()).data ?? [];
  // TODO(api): dependants' photos are pending data (api/pending-family.ts).
  const extras = useQuery(dependantExtrasQuery()).data ?? [];
  const teen = useLifeStage()?.stage === "teen";
  const [now] = useState(() => new Date());
  const helping = activeHeldGrants(held, now);

  return (
    <DropdownMenuContent align="end" className="w-[min(24rem,calc(100vw-2rem))] p-2">
      <DropdownMenuLabel className="flex flex-col gap-0.5 px-3 pt-2 pb-3">
        <span className="type-title-sm text-fg-heading">Whose record?</span>
        <span className="type-caption text-fg-caption">
          Switch between your record and the records you manage.
        </span>
      </DropdownMenuLabel>
      <ProfileMenuRow
        name={name}
        you
        detail={hin ? `HIN ${hin}` : "Your record"}
        current={current.kind === "self"}
        onSelect={() => onSwitch({ kind: "self" })}
      />
      {dependants.map((dependant) => (
        <ProfileMenuRow
          key={dependant.hin}
          name={dependant.name}
          photoUrl={extras.find((extra) => extra.hin === dependant.hin)?.photoUrl}
          tag={<Tag tone="success">Dependent</Tag>}
          detail={dependantLine(dependant, now)}
          current={current.kind === "dependant" && current.hin === dependant.hin}
          onSelect={() => onSwitch({ kind: "dependant", hin: dependant.hin })}
        />
      ))}
      {helping.map((grant) => (
        <ProfileMenuRow
          key={grant.id}
          name={grant.patient.name}
          tag={<Tag tone="brand">You help</Tag>}
          detail={heldGrantLine(grant)}
          current={current.kind === "proxy" && current.grantId === grant.id}
          onSelect={() => onSwitch({ kind: "proxy", grantId: grant.id, hin: grant.patient.hin })}
        />
      ))}
      {!teen && (
        <DropdownMenuItem asChild className="justify-center py-2.5">
          <Link to="/patient/family" className="type-body-sm-medium text-primary">
            Manage family & proxy
          </Link>
        </DropdownMenuItem>
      )}
      <DropdownMenuSeparator />
      <DropdownMenuItem asChild className="px-3 py-2">
        <Link to="/patient/settings" className="type-body-sm-regular">
          <GearSixIcon />
          Settings
        </Link>
      </DropdownMenuItem>
      <DropdownMenuItem
        onSelect={onLogOut}
        className="px-3 py-2 type-body-sm-regular text-error-500 focus:text-error-500"
      >
        <SignOutIcon />
        Log out
      </DropdownMenuItem>
    </DropdownMenuContent>
  );
}
