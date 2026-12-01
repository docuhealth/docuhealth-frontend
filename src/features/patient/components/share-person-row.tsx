import { ClockIcon } from "@phosphor-icons/react";
import { Link, type LinkProps } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { PersonAvatar } from "@/components/dashboard/person-avatar";
import { Tag } from "@/features/patient/components/tag";

/**
 * A row in "Your shares", "Revoked permissions" or "Access history": their photo or initials, name, where (or what
 * access), a clock line, and a tag; it opens `to` when given. Goes inside a `RecordList`.
 */
export function SharePersonRow({
  name,
  avatarName = name,
  photoUrl,
  detail,
  when,
  tag,
  to,
  params,
}: {
  name: string;
  /** Whose initials the avatar shows, when not `name` (e.g. the patient's for "You"). */
  avatarName?: string;
  photoUrl: string | null;
  detail: string;
  when: string;
  tag: { tone: ComponentProps<typeof Tag>["tone"]; label: string };
  to?: LinkProps["to"];
  params?: LinkProps["params"];
}) {
  const body = (
    <>
      <PersonAvatar name={avatarName} src={photoUrl} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate type-body-sm-medium text-fg-heading">{name}</span>
        <span className="truncate type-caption text-fg-body">{detail}</span>
        <span className="flex items-center gap-1 type-caption text-fg-caption">
          <ClockIcon aria-hidden className="size-3.5 shrink-0" />
          <span className="truncate">{when}</span>
        </span>
      </span>
      <span className="self-start">
        <Tag tone={tag.tone}>{tag.label}</Tag>
      </span>
    </>
  );
  return (
    <li>
      {to ? (
        <Link
          to={to}
          params={params}
          className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface"
        >
          {body}
        </Link>
      ) : (
        <div className="flex items-center gap-3 px-4 py-3">{body}</div>
      )}
    </li>
  );
}
