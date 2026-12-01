import { CaretRightIcon, UserIcon, UserPlusIcon } from "@phosphor-icons/react";

/**
 * Where a Family & proxy list has no one yet. With `onAdd` it's a card that opens the way to add
 * someone ("Add someone you trust", with a chevron); without, a dashed note ("No one yet").
 */
export function FamilyPlaceholderCard({
  title,
  description,
  onAdd,
}: {
  title: string;
  description: string;
  onAdd?: () => void;
}) {
  const text = (
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="type-body-sm-medium text-fg-heading">{title}</span>
      <span className="type-caption text-fg-caption">{description}</span>
    </span>
  );
  return onAdd ? (
    <button
      type="button"
      onClick={onAdd}
      className="flex w-full items-center gap-3 rounded-xl border bg-card px-4 py-3 text-left transition-colors hover:border-primary/40"
    >
      <span className="grid size-9 shrink-0 place-content-center rounded-full bg-purple-500/10 text-purple-500">
        <UserPlusIcon className="size-4" aria-hidden />
      </span>
      {text}
      <CaretRightIcon className="size-4 shrink-0 text-fg-caption" aria-hidden />
    </button>
  ) : (
    <div className="flex w-full items-center gap-3 rounded-xl border border-dashed border-divider px-4 py-3">
      <span className="grid size-9 shrink-0 place-content-center rounded-full bg-surface text-fg-caption">
        <UserIcon className="size-4" aria-hidden />
      </span>
      {text}
    </div>
  );
}
