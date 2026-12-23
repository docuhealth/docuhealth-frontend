import { RequiredMark } from "@/components/required-mark";
import { DURATIONS, durationEnds, durationHint } from "@/features/patient/lib/family";
import { cn } from "@/lib/utils";

/**
 * "How long?": a proxy's access length as chips (30 days … No end), with when it would end
 * underneath. The length counts from `from` (when the proxy accepted), else from now. A length
 * that would already be over is greyed out: the grant has to be ended instead.
 */
export function ProxyDurationChips({
  value,
  onChange,
  now,
  from = null,
  lengths,
}: {
  value: number;
  onChange: (days: number) => void;
  now: Date;
  from?: Date | null;
  /** Only these lengths (days); all of them when left out. */
  lengths?: readonly number[];
}) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-3 flex items-center gap-1 type-body-sm-medium text-fg-heading">
        How long? <RequiredMark />
      </legend>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {DURATIONS.filter(({ days }) => lengths?.includes(days) ?? true).map((option) => {
          const over = durationEnds(option.days, from ?? now) <= now;
          return (
            <label
              key={option.days}
              className={cn(
                "cursor-pointer rounded-full border bg-card px-3 py-1.5 text-center type-body-sm-regular text-fg-caption transition-colors hover:text-fg-heading has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                "has-checked:border-primary has-checked:bg-primary/10 has-checked:text-primary",
                "has-disabled:cursor-not-allowed has-disabled:opacity-50 has-disabled:hover:text-fg-caption",
              )}
            >
              <input
                type="radio"
                name="proxy-duration"
                value={option.days}
                checked={value === option.days}
                disabled={over}
                onChange={() => onChange(option.days)}
                className="sr-only"
              />
              {option.label}
            </label>
          );
        })}
      </div>
      <p className="type-caption text-fg-caption">{durationHint(value, now, from)}</p>
    </fieldset>
  );
}
