import { type DocumentFilter, documentFilters } from "@/features/patient/lib/documents";

/** "All / Results / Prescriptions / Vaccines / Uploaded / Reports / Bills" chips. */
export function DocumentFilterChips({
  value,
  onChange,
}: {
  value: DocumentFilter;
  onChange: (filter: DocumentFilter) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {documentFilters.map((filter) => (
        <button
          key={filter.value}
          type="button"
          onClick={() => onChange(filter.value)}
          aria-pressed={value === filter.value}
          className={
            value === filter.value
              ? "rounded-full bg-fg-heading px-4 py-2 type-body-sm-medium text-white"
              : "rounded-full bg-card px-4 py-2 type-body-sm-regular text-fg-heading ring-1 ring-line hover:ring-fg-caption/40"
          }
        >
          {filter.label}
        </button>
      ))}
    </div>
  );
}
