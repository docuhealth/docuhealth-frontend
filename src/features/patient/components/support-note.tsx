import { InfoIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

/** An amber note in a report dialog, e.g. what happens to a wrong-information report. */
export function SupportNote({ children }: { children: ReactNode }) {
  return (
    <p className="flex gap-2 rounded-lg border border-warning-500/30 bg-warning-100 px-3 py-2.5 type-caption text-warning-700">
      <InfoIcon aria-hidden className="mt-px size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
