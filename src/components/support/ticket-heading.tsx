import { FileTextIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

/** A ticket page's title with its status tag, a ruled line of `details` under it, and its `actions`. */
export function TicketHeading({
  title,
  status,
  details,
  actions,
}: {
  title: string;
  status: ReactNode;
  details: string[];
  actions: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-start gap-3 sm:items-center">
        <span className="grid size-12 shrink-0 place-content-center rounded-full border bg-card text-fg-body">
          <FileTextIcon className="size-5" />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h1 className="type-h4">{title}</h1>
            {status}
          </div>
          {/* Ruled between details; the clipping hides the rule that would start each line. */}
          <div className="overflow-hidden">
            <p className="-ml-3.25 flex flex-wrap gap-y-1 type-body-sm-regular text-fg-caption">
              {details.map((detail) => (
                <span key={detail} className="border-l border-divider px-3">
                  {detail}
                </span>
              ))}
            </p>
          </div>
        </div>
      </div>
      <div className="flex w-full flex-wrap gap-4 *:flex-1 sm:w-auto sm:*:flex-none">{actions}</div>
    </div>
  );
}
