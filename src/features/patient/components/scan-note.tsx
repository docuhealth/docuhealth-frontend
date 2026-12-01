import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tones = {
  info: "bg-info-100 text-info-700",
  warning: "bg-warning-100 text-warning-700",
};

/**
 * A tinted note, blue on the scan pages ("Your doctor will go through this report with you…"),
 * amber for a warning ("1 result is outside the normal range").
 */
export function ScanNote({
  title,
  tone = "info",
  children,
}: {
  title?: string;
  tone?: keyof typeof tones;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1 rounded-lg px-3 py-2.5", tones[tone])}>
      {title && <p className="type-body-sm-tight-semibold">{title}</p>}
      <p className="type-caption">{children}</p>
    </div>
  );
}
