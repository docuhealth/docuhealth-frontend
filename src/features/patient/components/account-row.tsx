import { CaretRightIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { RequiredMark } from "@/components/required-mark";

/** An Account row: a small uppercase label over its value, opening `onClick`'s dialog. */
export function AccountRow({
  label,
  value,
  onClick,
}: {
  label: string;
  /** `null` shows "Not added". */
  value: ReactNode;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="flex w-full items-center gap-3 py-3 text-left transition-colors hover:bg-surface"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex items-center gap-0.5 type-caption-medium tracking-wide text-fg-caption uppercase">
            {label} <RequiredMark />
          </span>
          <span className="flex min-w-0 items-center gap-1.5 type-body-sm-medium text-fg-heading">
            {value ?? <span className="text-fg-caption">Not added</span>}
          </span>
        </span>
        <CaretRightIcon className="size-4 shrink-0 text-fg-caption" aria-hidden />
      </button>
    </li>
  );
}
