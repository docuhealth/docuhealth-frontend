import { type Icon, KeyIcon, ShieldCheckIcon, UsersThreeIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { FormDialogFooter } from "@/components/dashboard/form-dialog";
import { PersonAvatar } from "@/components/dashboard/person-avatar";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SectionLabel } from "@/features/patient/components/patient-ui";
import { Tag } from "@/features/patient/components/tag";
import { ageWords } from "@/features/patient/lib/family";
import { cn } from "@/lib/utils";

/** The three things a change of account always says, each with its icon. */
const topics = {
  login: { icon: KeyIcon, tint: "bg-warning-100 text-warning-700" },
  access: { icon: UsersThreeIcon, tint: "bg-info-100 text-info-700" },
  records: { icon: ShieldCheckIcon, tint: "bg-success-100 text-success-700" },
} satisfies Record<string, { icon: Icon; tint: string }>;

export type StageChangePoint = { topic: keyof typeof topics; title: string; detail: string };

/**
 * Before someone moves from child to teen, or teen to adult: who it's for, from what to what, and
 * what it means, then "Remind me later" and the button that goes on (`children`).
 */
export function StageChangeStep({
  icon: HeaderIcon,
  tone,
  title,
  description,
  person,
  change,
  listTitle,
  points,
  children,
}: {
  icon: Icon;
  tone: "brand" | "success";
  title: string;
  description: string;
  person: { name: string; dob: string; hin: string; photoUrl?: string | null };
  /** "Child → Teen". */
  change: string;
  listTitle: string;
  points: StageChangePoint[];
  children: ReactNode;
}) {
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-6 pt-6 pb-6">
        <header className="flex flex-col items-center gap-3 text-center">
          <span
            className={cn(
              "grid size-16 place-content-center rounded-full",
              tone === "success" ? "bg-success-100 text-success-700" : "bg-brand-50 text-primary",
            )}
          >
            <HeaderIcon className="size-7" aria-hidden />
          </span>
          <DialogTitle className="type-h4 text-fg-heading">{title}</DialogTitle>
          <DialogDescription className="max-w-90 type-body-sm-regular text-fg-caption">
            {description}
          </DialogDescription>
        </header>

        <div className="flex items-center gap-3 rounded-lg border px-4 py-3">
          <PersonAvatar name={person.name} src={person.photoUrl ?? null} size="xl" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate type-title-sm text-fg-heading">{person.name}</span>
            <span className="type-caption text-fg-caption">
              {ageWords(person.dob)} · HIN {person.hin}
            </span>
          </span>
          <span className="shrink-0">
            <Tag tone="info">{change}</Tag>
          </span>
        </div>

        <section aria-label={listTitle} className="flex flex-col gap-2">
          <SectionLabel>{listTitle}</SectionLabel>
          <ul className="flex flex-col divide-y rounded-lg border px-4">
            {points.map((point) => {
              const { icon: PointIcon, tint } = topics[point.topic];
              return (
                <li key={point.topic} className="flex items-center gap-3 py-3">
                  <span
                    className={cn("grid size-9 shrink-0 place-content-center rounded-full", tint)}
                  >
                    <PointIcon className="size-5" aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="type-body-sm-medium text-fg-heading">{point.title}</span>
                    <span className="type-caption text-fg-caption">{point.detail}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      <FormDialogFooter closeLabel="Remind me later">{children}</FormDialogFooter>
    </>
  );
}
