import type { ShareFilter } from "@/features/patient/lib/sharing";

const labels: Record<ShareFilter, string> = {
  all: "All",
  active: "Active",
  expired: "Expired",
  stopped: "Stopped",
};

/** "All (4) / Active (1) / Expired (2) / Stopped (1)" chips over "Your shares". */
export function ShareFilterChips({
  value,
  counts,
  onChange,
}: {
  value: ShareFilter;
  counts: Record<ShareFilter, number>;
  onChange: (filter: ShareFilter) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {(Object.keys(labels) as ShareFilter[]).map((filter) => (
        <button
          key={filter}
          type="button"
          onClick={() => onChange(filter)}
          aria-pressed={value === filter}
          className={
            value === filter
              ? "rounded-full bg-fg-heading px-4 py-2 type-body-sm-medium text-white"
              : "rounded-full bg-card px-4 py-2 type-body-sm-regular text-fg-heading ring-1 ring-line hover:ring-fg-caption/40"
          }
        >
          {labels[filter]} ({counts[filter]})
        </button>
      ))}
    </div>
  );
}
