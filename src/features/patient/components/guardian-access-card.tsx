import { useState } from "react";
import { toast } from "sonner";
import { PersonAvatar } from "@/components/dashboard/person-avatar";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import {
  type Power,
  type ProxyGrant,
  useAddProxy,
  useUpdateProxy,
} from "@/features/patient/api/family";
import type { Guardian } from "@/features/patient/api/pending-life-stage";
import { ProxyDurationChips } from "@/features/patient/components/proxy-duration-chips";
import { ProxyRemoveDialog } from "@/features/patient/components/proxy-remove-dialog";
import { endedLine } from "@/features/patient/lib/family";
import { getErrorMessage } from "@/lib/api";

const choices: { power: Power; label: string }[] = [
  { power: "view", label: "View my records" },
  { power: "book", label: "Book appointments" },
  { power: "message", label: "Message my care team" },
];
/** What switching a parent on gives them, as the design has it; changed right below. */
const START = { powers: ["view", "book"] satisfies Power[], durationDays: 60 };
const LENGTHS = [30, 60, 90, 365];

/**
 * A parent whose access ended when the patient turned 18: switch it back on for part of the
 * record, for a while. It's an ordinary proxy grant, saved as each choice is made.
 */
export function GuardianAccessCard({
  guardian,
  grant,
  now,
}: {
  guardian: Guardian;
  /** What they share with them now, if anything. */
  grant: ProxyGrant | null;
  now: Date;
}) {
  const add = useAddProxy();
  const update = useUpdateProxy();
  // Kept here so "Proxy removed!" outlives the grant.
  const [removing, setRemoving] = useState<ProxyGrant | null>(null);
  const first = guardian.firstName;
  const saving = add.isPending || update.isPending;
  const onError = (error: unknown) => toast.error(getErrorMessage(error));

  const save = (change: { powers?: Power[]; durationDays?: number }) =>
    grant &&
    update.mutate(
      { id: grant.id, ...change },
      { onSuccess: () => toast.success(`${first}’s access is updated`), onError },
    );

  const setPower = (power: Power, on: boolean) => {
    if (!grant) return;
    const powers = on ? [...grant.powers, power] : grant.powers.filter((each) => each !== power);
    if (powers.length) save({ powers });
    else toast.error(`Switch ${first}’s access off instead`);
  };

  return (
    <div className="flex flex-col divide-y rounded-xl border bg-card">
      <div className="flex items-center gap-3 px-4 py-3">
        <PersonAvatar name={guardian.name} src={guardian.photoUrl} />
        <label htmlFor="guardian-access" className="flex min-w-0 flex-1 flex-col">
          <span className="truncate type-body-sm-medium text-fg-heading">{guardian.name}</span>
          <span className="truncate type-caption text-fg-caption">
            {guardian.relationship} ·{" "}
            {!grant
              ? endedLine(guardian.accessEndedAt, now)
              : grant.status === "pending"
                ? "Waiting for them to accept"
                : "Limited access"}
          </span>
        </label>
        <Switch
          id="guardian-access"
          checked={!!grant || add.isPending}
          disabled={saving}
          onCheckedChange={(on) =>
            on
              ? add.mutate(
                  { hin: guardian.hin, relationship: guardian.relationship, ...START },
                  { onError },
                )
              : setRemoving(grant)
          }
        />
      </div>
      {grant && (
        <div className="flex flex-col gap-4 px-4 py-4">
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-3 type-body-sm-medium text-fg-heading">
              What {first} can do
            </legend>
            {choices.map(({ power, label }) => (
              <div key={power} className="flex items-center gap-2">
                <Checkbox
                  id={`guardian-${power}`}
                  checked={grant.powers.includes(power)}
                  disabled={saving}
                  onCheckedChange={(on) => setPower(power, on === true)}
                />
                <label
                  htmlFor={`guardian-${power}`}
                  className="type-body-sm-regular text-fg-heading"
                >
                  {label}
                </label>
              </div>
            ))}
            {/* TODO(api): a proxy can only be given "view and pay" bills, not view alone. */}
            <div className="flex items-center gap-2">
              <Checkbox id="guardian-bills" checked={false} disabled />
              <label htmlFor="guardian-bills" className="type-body-sm-regular text-fg-caption">
                View my bills (no payments) · Coming soon
              </label>
            </div>
          </fieldset>
          <ProxyDurationChips
            value={grant.durationDays}
            onChange={(durationDays) => save({ durationDays })}
            now={now}
            from={grant.acceptedAt ? new Date(grant.acceptedAt) : null}
            lengths={LENGTHS}
          />
          <p className="type-caption text-fg-caption">
            Private visits and notes always stay hidden.
          </p>
        </div>
      )}
      {removing && (
        <ProxyRemoveDialog
          grant={removing}
          onClose={() => setRemoving(null)}
          onRemoved={() => setRemoving(null)}
        />
      )}
    </div>
  );
}
