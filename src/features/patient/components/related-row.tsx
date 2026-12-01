import { CaretRightIcon } from "@phosphor-icons/react";
import { Link, type LinkProps } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tiles = {
  info: "bg-info-100 text-info-600",
  success: "bg-success-100 text-success-700",
  purple: "bg-purple-500/10 text-purple-500",
  warning: "bg-warning-100 text-warning-500",
  neutral: "bg-surface text-fg-body",
  error: "bg-error-100 text-error-500",
};

/**
 * A row in a "From this visit", "Next steps" or "Related" list: an icon on a tinted tile, a title
 * and a line, an optional tag, and a chevron when it opens `to` (or runs `onClick`). With `href`
 * it's a plain link (e.g. `tel:`, `mailto:`). Goes inside a `RecordList`.
 */
export function RelatedRow({
  icon,
  tone = "neutral",
  title,
  detail,
  status,
  to,
  params,
  onClick,
  href,
  wrap = false,
}: {
  icon?: ReactNode;
  tone?: keyof typeof tiles;
  title: ReactNode;
  detail?: ReactNode;
  status?: ReactNode;
  to?: LinkProps["to"];
  params?: LinkProps["params"];
  onClick?: () => void;
  href?: string;
  /** Let a long title (an address) wrap instead of being cut off. */
  wrap?: boolean;
}) {
  const body = (
    <>
      {icon && (
        <span
          className={cn(
            "grid size-9 shrink-0 place-content-center rounded-md [&_img]:size-5 [&_svg]:size-5",
            tiles[tone],
          )}
        >
          {icon}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span
          className={cn("type-body-sm-medium text-fg-heading", wrap ? "break-words" : "truncate")}
        >
          {title}
        </span>
        {detail && <span className="truncate type-caption text-fg-caption">{detail}</span>}
      </span>
      {status}
      {(to || onClick) && (
        <CaretRightIcon className="size-4 shrink-0 text-fg-caption" aria-hidden />
      )}
    </>
  );
  const rowClass = "flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface";
  return (
    <li>
      {onClick ? (
        <button type="button" onClick={onClick} className={cn("w-full text-left", rowClass)}>
          {body}
        </button>
      ) : href ? (
        <a href={href} className={rowClass}>
          {body}
        </a>
      ) : to ? (
        <Link to={to} params={params} className={rowClass}>
          {body}
        </Link>
      ) : (
        <div className="flex items-center gap-3 px-4 py-3">{body}</div>
      )}
    </li>
  );
}
