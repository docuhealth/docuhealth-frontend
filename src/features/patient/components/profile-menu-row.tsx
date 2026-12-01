import { CaretRightIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { PersonAvatar } from "@/components/dashboard/person-avatar";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

/**
 * A person in "Whose record?": photo or initials, name and tag, a line about them, and a filled
 * radio when theirs is the record showing (a chevron otherwise).
 */
export function ProfileMenuRow({
  name,
  you = false,
  photoUrl = null,
  tag,
  detail,
  current,
  onSelect,
}: {
  name: string;
  /** The signed-in patient's own row: "(you)" after the name, not in the initials. */
  you?: boolean;
  photoUrl?: string | null;
  tag?: ReactNode;
  detail: string;
  current: boolean;
  onSelect: () => void;
}) {
  return (
    <DropdownMenuItem
      onSelect={onSelect}
      aria-current={current ? "true" : undefined}
      className={cn("gap-3 rounded-lg px-3 py-2.5", current && "bg-surface")}
    >
      <PersonAvatar name={name} src={photoUrl} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate type-body-sm-medium text-fg-heading">
            {you ? `${name} (you)` : name}
          </span>
          {tag}
        </span>
        <span className="truncate type-caption text-fg-caption">{detail}</span>
      </span>
      {current ? (
        <span
          aria-hidden
          className="grid size-5 shrink-0 place-content-center rounded-full border-2 border-primary"
        >
          <span className="size-2.5 rounded-full bg-primary" />
        </span>
      ) : (
        <CaretRightIcon className="size-4 shrink-0 text-fg-caption" aria-hidden />
      )}
    </DropdownMenuItem>
  );
}
