import { cn } from "@/lib/utils";

/** One choice out of a few, as a row of radio chips (e.g. "How long?"), under `legend`. */
export function ShareChoiceChips<T extends string>({
  name,
  legend,
  options,
  value,
  onChange,
}: {
  name: string;
  legend: string;
  options: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={legend} className="flex flex-wrap gap-2">
      {(Object.keys(options) as T[]).map((option) => (
        <label
          key={option}
          className={cn(
            "min-w-24 flex-1 cursor-pointer rounded-md border bg-card px-3 py-2 text-center type-body-sm-regular text-fg-caption transition-colors hover:text-fg-heading has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
            "has-checked:border-primary has-checked:bg-primary/10 has-checked:text-primary",
          )}
        >
          <input
            type="radio"
            name={name}
            value={option}
            checked={value === option}
            onChange={() => onChange(option)}
            className="sr-only"
          />
          {options[option]}
        </label>
      ))}
    </div>
  );
}
