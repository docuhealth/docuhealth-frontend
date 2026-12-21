import type { ReactNode } from "react";
import { formatDateCommaTime } from "@/lib/format";

/** One entry of a shared record: its title, when and where it was recorded, then the record. */
export function SharedEntryCard({
  title,
  at,
  facility,
  by,
  children,
}: {
  title: string;
  at: string;
  facility: string | null;
  by?: string | null;
  children: ReactNode;
}) {
  return (
    <li className="flex flex-col gap-3 rounded-lg border p-4">
      <header className="flex flex-col gap-0.5">
        <h3 className="type-heading-sm text-fg-heading">{title}</h3>
        <p className="type-caption text-fg-caption">
          {[formatDateCommaTime(new Date(at)), facility, by].filter(Boolean).join(" · ")}
        </p>
      </header>
      {children}
    </li>
  );
}
