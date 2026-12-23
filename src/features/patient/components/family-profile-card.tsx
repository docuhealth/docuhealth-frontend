import { CaretRightIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { PersonAvatar } from "@/components/dashboard/person-avatar";

/** A person's card at the top of their page, with a tag on the right; opens their details. */
export function FamilyProfileCard({
  name,
  you = false,
  photoUrl = null,
  detail,
  status,
  onOpen,
}: {
  name: string;
  /** The signed-in patient's own: "(you)" after the name, not in the initials. */
  you?: boolean;
  photoUrl?: string | null;
  detail: string;
  status?: ReactNode;
  /** Leave out for a card that opens nothing. */
  onOpen?: () => void;
}) {
  const body = (
    <>
      <PersonAvatar name={name} src={photoUrl} size="xl" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="type-title-sm break-words text-fg-heading">
          {you ? `${name} (you)` : name}
        </span>
        <span className="truncate type-caption text-fg-caption">{detail}</span>
      </span>
      {status && <span className="shrink-0">{status}</span>}
    </>
  );
  const className = "flex w-full items-center gap-3 rounded-xl border bg-card px-4 py-3 text-left";
  if (!onOpen) return <div className={className}>{body}</div>;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${name}’s details`}
      className={`${className} transition-colors hover:border-primary/40`}
    >
      {body}
      <CaretRightIcon className="size-4 shrink-0 text-fg-caption" aria-hidden />
    </button>
  );
}
