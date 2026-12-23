import {
  BellIcon,
  CalendarDotsIcon,
  CheckIcon,
  type Icon,
  ShieldCheckIcon,
  UsersThreeIcon,
  WarningCircleIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { ProxyGrant } from "@/features/patient/api/family";
import type { FormerDependant } from "@/features/patient/api/pending-family";
import { DependantRemoveDialog } from "@/features/patient/components/dependant-remove-dialog";
import { FamilyProfileCard } from "@/features/patient/components/family-profile-card";
import { SectionLabel } from "@/features/patient/components/patient-ui";
import { ProxyLeaveDialog } from "@/features/patient/components/proxy-leave-dialog";
import { Tag } from "@/features/patient/components/tag";
import { ageWords } from "@/features/patient/lib/family";
import { formatDay } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useActiveProfileStore } from "@/stores/active-profile-store";
import { useAuthStore } from "@/stores/auth-store";

type Point = { icon: Icon; tint: string; title: string; detail: string; off?: boolean };

const danger =
  "h-11 w-full border-error-500 type-heading-sm text-error-500 hover:bg-error-100 hover:text-error-500";

const ended: Point[] = [
  {
    icon: WarningCircleIcon,
    tint: "bg-error-100 text-error-500",
    title: "No access to their records",
    detail: "You can’t view, book or message for them.",
  },
  {
    icon: UsersThreeIcon,
    tint: "bg-info-100 text-info-700",
    title: "They can share access again",
    detail: "If they choose to, it will show up here.",
  },
  {
    icon: BellIcon,
    tint: "bg-warning-100 text-warning-700",
    title: "We’ll keep you posted",
    detail: "You’ll get a notification if your access changes.",
  },
];

/** What a grant from them lets the patient do, ticked or crossed. */
function sharedPoints({ powers }: ProxyGrant): Point[] {
  const point = (on: boolean, title: string, detail: string): Point => ({
    icon: on ? CheckIcon : XIcon,
    tint: on ? "bg-success-100 text-success-700" : "bg-line text-fg-caption",
    title,
    detail: on ? detail : "Not shared with you",
    off: !on,
  });
  return [
    point(powers.includes("view"), "View records", "Results, vaccines and medicines"),
    point(powers.includes("book"), "Book appointments", "At any DocuHealth clinic"),
    point(powers.includes("message"), "Messages", "With their care teams"),
    point(powers.includes("pay"), "Bills", "View and pay their bills"),
    {
      icon: ShieldCheckIcon,
      tint: "bg-line text-fg-caption",
      title: "Private visits & notes",
      detail: "Always hidden from family",
      off: true,
    },
  ];
}

/**
 * Someone who was the patient's dependant until they turned 18: their access has ended, or the
 * part of the record they've chosen to share since (`grant`), with ways to open it or stop.
 */
export function FormerDependantDetails({
  person,
  grant,
}: {
  person: FormerDependant;
  grant: ProxyGrant | null;
}) {
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState<"remove" | "leave" | null>(null);
  const points = grant ? sharedPoints(grant) : ended;

  const actAs = (to: "/patient" | "/patient/appointments") => {
    const userId = useAuthStore.getState().session?.user.id;
    if (!grant || !userId) return;
    useActiveProfileStore
      .getState()
      .switchTo(userId, { kind: "proxy", grantId: grant.id, hin: person.hin });
    void navigate({ to });
  };

  return (
    <>
      <FamilyProfileCard
        name={person.name}
        photoUrl={person.photoUrl}
        detail={`${ageWords(person.dob)} · HIN ${person.hin}`}
        status={<Tag tone="success">Adult</Tag>}
      />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <section
          aria-label="Your access"
          className="flex flex-col items-center gap-4 rounded-xl border bg-card p-6 text-center"
        >
          <span className="grid size-14 place-content-center rounded-full bg-brand-50 text-primary">
            {grant ? (
              <UsersThreeIcon className="size-6" aria-hidden />
            ) : (
              <ShieldCheckIcon className="size-6" aria-hidden />
            )}
          </span>
          <div className="flex flex-col gap-1">
            <h2 className="type-title-sm text-fg-heading">
              {grant ? "You have limited access" : "Your access has ended"}
            </h2>
            <p className="type-body-sm-regular text-fg-body">
              {grant
                ? "They’ve chosen to share part of their record with you."
                : "They turned 18 and now manage their own health record. Their information is no longer shown here."}
            </p>
          </div>
          {(!grant || grant.endsAt) && (
            <p className="flex items-center gap-1.5 rounded-md bg-line px-3 py-1 type-caption text-fg-caption">
              <CalendarDotsIcon className="size-4" aria-hidden />
              {grant?.endsAt
                ? `Shared until ${formatDay(new Date(grant.endsAt))}`
                : `Ended ${formatDay(new Date(person.accessEndedAt))}`}
            </p>
          )}
          {grant && (
            <div className="grid w-full grid-cols-1 gap-3 *:h-11 sm:grid-cols-2">
              <Button
                type="button"
                className="type-heading-sm"
                disabled={!grant.powers.includes("view")}
                onClick={() => actAs("/patient")}
              >
                View records
              </Button>
              <Button
                type="button"
                variant="outline"
                className="type-heading-sm text-primary"
                disabled={!grant.powers.includes("book")}
                onClick={() => actAs("/patient/appointments")}
              >
                Book appointment
              </Button>
            </div>
          )}
        </section>

        <div className="flex flex-col gap-4">
          <section
            aria-label={grant ? "What you can do" : "What this means"}
            className="flex flex-col gap-2"
          >
            <SectionLabel>{grant ? "What you can do" : "What this means"}</SectionLabel>
            <ul className="flex flex-col gap-4 rounded-xl border bg-card p-4">
              {points.map(({ icon: PointIcon, tint, title, detail, off }) => (
                <li key={title} className="flex items-center gap-3">
                  <span
                    className={cn("grid size-9 shrink-0 place-content-center rounded-full", tint)}
                  >
                    <PointIcon className="size-4" aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span
                      className={cn(
                        "type-body-sm-medium",
                        off ? "text-fg-caption" : "text-fg-heading",
                      )}
                    >
                      {title}
                    </span>
                    <span className="type-caption text-fg-caption">{detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <Button
            type="button"
            variant="outline"
            className={danger}
            onClick={() => setConfirming(grant ? "leave" : "remove")}
          >
            {grant ? "Stop my access" : "Remove dependent"}
          </Button>
        </div>
      </div>
      {confirming === "leave" && grant && (
        <ProxyLeaveDialog
          grant={grant}
          onClose={() => setConfirming(null)}
          onLeft={() => setConfirming(null)}
        />
      )}
      {confirming === "remove" && (
        <DependantRemoveDialog
          person={person}
          onClose={() => setConfirming(null)}
          onRemoved={() => void navigate({ to: "/patient/family" })}
        />
      )}
    </>
  );
}
