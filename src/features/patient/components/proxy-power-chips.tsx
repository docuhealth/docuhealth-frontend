import { CheckIcon, XIcon } from "@phosphor-icons/react";
import { POWERS, type Power } from "@/features/patient/api/family";
import { powerInfo } from "@/features/patient/lib/family";
import { cn } from "@/lib/utils";

/** "What Grace lets you do": every power, green with a tick if granted, grey with a cross if not. */
export function ProxyPowerChips({ powers }: { powers: Power[] }) {
  return (
    <ul aria-label="Powers" className="flex flex-wrap gap-2">
      {POWERS.map((power) => {
        const granted = powers.includes(power);
        return (
          <li
            key={power}
            aria-label={`${powerInfo[power].short}: ${granted ? "allowed" : "not allowed"}`}
            className={cn(
              "flex items-center gap-1 rounded-full px-3 py-1 type-caption-medium",
              granted ? "bg-success-100 text-success-700" : "bg-line text-fg-caption",
            )}
          >
            {granted ? (
              <CheckIcon weight="bold" className="size-3" aria-hidden />
            ) : (
              <XIcon weight="bold" className="size-3" aria-hidden />
            )}
            {powerInfo[power].short}
          </li>
        );
      })}
    </ul>
  );
}
