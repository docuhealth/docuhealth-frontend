import type { ReactNode } from "react";

/** A labelled part of a shared record, e.g. "Diagnosis: Stable angina"; left out when empty. */
export function SharedDetail({ label, children }: { label: string; children: ReactNode }) {
  if (!children || (Array.isArray(children) && children.length === 0)) return null;
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="type-caption text-fg-caption">{label}</dt>
      <dd className="type-body-sm-regular whitespace-pre-line text-fg-body">{children}</dd>
    </div>
  );
}
