import { CaretRightIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tiles = {
  neutral: "border bg-surface text-fg-body",
  error: "bg-error-100 text-error-500",
};

/**
 * A Settings row inside a `RecordList`: an icon tile, a title and a line, then a control (a
 * switch, a tag, a button). With `onClick` the whole row is a button with a chevron. `titleFor`
 * makes the title the label of the control with that id.
 */
export function SettingRow({
  icon,
  tone = "neutral",
  title,
  detail,
  titleFor,
  control,
  onClick,
  wrap = false,
}: {
  icon: ReactNode;
  tone?: keyof typeof tiles;
  title: ReactNode;
  detail?: ReactNode;
  titleFor?: string;
  control?: ReactNode;
  onClick?: () => void;
  /** Let a long `detail` wrap instead of cutting it short. */
  wrap?: boolean;
}) {
  const body = (
    <>
      <span
        className={cn(
          "grid size-9 shrink-0 place-content-center rounded-md [&_svg]:size-5",
          tiles[tone],
        )}
      >
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        {titleFor ? (
          <label htmlFor={titleFor} className="truncate type-body-sm-medium text-fg-heading">
            {title}
          </label>
        ) : (
          <span className="truncate type-body-sm-medium text-fg-heading">{title}</span>
        )}
        {detail && (
          <span
            id={titleFor && `${titleFor}-detail`}
            className={cn("type-caption text-fg-caption", !wrap && "truncate")}
          >
            {detail}
          </span>
        )}
      </span>
      {control}
      {onClick && <CaretRightIcon className="size-4 shrink-0 text-fg-caption" aria-hidden />}
    </>
  );
  return (
    <li>
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface"
        >
          {body}
        </button>
      ) : (
        <div className="flex items-center gap-3 px-4 py-3">{body}</div>
      )}
    </li>
  );
}
