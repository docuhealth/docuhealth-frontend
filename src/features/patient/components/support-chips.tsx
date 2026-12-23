import { cn } from "@/lib/utils";

/**
 * One-choice chips, e.g. what a message is about; none is chosen until the patient picks. Goes
 * in a `FieldSet` whose legend names them.
 */
export function SupportChips({
  options,
  value,
  onChange,
  invalid,
}: {
  options: readonly { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => {
        const chosen = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={chosen}
            onClick={() => onChange(option.value)}
            className={cn(
              "rounded-full px-3 py-1.5 type-caption-medium ring-1",
              chosen
                ? "bg-brand-50 text-primary ring-primary"
                : "bg-card text-fg-caption ring-line hover:ring-fg-caption/40",
              invalid && !chosen && "ring-destructive/60",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
