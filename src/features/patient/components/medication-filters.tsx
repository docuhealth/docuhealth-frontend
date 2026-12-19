import { SearchField } from "@/components/dashboard/search-field";
import { FilterSelect } from "@/components/dashboard/filter-select";

/** "Any hospital", the filter's empty choice. */
export const ANY_HOSPITAL = "any";

/** The medicines list's search by name and hospital filter (19 Dec handoff). */
export function MedicationFilters({
  search,
  onSearch,
  hospital,
  onHospital,
  hospitals,
}: {
  search: string;
  onSearch: (search: string) => void;
  hospital: string;
  onHospital: (hospital: string) => void;
  /** The hospitals the patient's medicines came from, by sqid. */
  hospitals: Record<string, string>;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <SearchField
        label="Search medications"
        placeholder="Search by name"
        value={search}
        onChange={onSearch}
        size="lg"
        clearable
        className="sm:flex-1"
      />
      <FilterSelect
        label="Hospital"
        value={hospital}
        options={{ [ANY_HOSPITAL]: "All hospitals", ...hospitals }}
        onChange={onHospital}
        className="h-12"
      />
    </div>
  );
}
