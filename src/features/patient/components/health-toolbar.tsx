import { Link } from "@tanstack/react-router";
import timelineIconUrl from "@/assets/svgs/timeline.svg";
import trendsIconUrl from "@/assets/svgs/trends.svg";
import { SearchField } from "@/components/dashboard/search-field";
import { Button } from "@/components/ui/button";

/** The Health page's search over the record kinds, and its Trends and Timeline buttons. */
export function HealthToolbar({
  search,
  onSearch,
}: {
  search: string;
  onSearch: (search: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3 md:flex-row">
      <SearchField
        label="Search your records"
        placeholder="Search your records"
        value={search}
        onChange={onSearch}
        size="lg"
        clearable
        // As tall as the Trends and Timeline buttons beside it.
        className="h-11 md:flex-1"
      />
      <div className="grid grid-cols-2 gap-3 md:w-96">
        <Button variant="outline" className="h-11 bg-card text-fg-heading" asChild>
          <Link to="/patient/health/trends">
            <img src={trendsIconUrl} alt="" className="size-4.5" />
            Trends
          </Link>
        </Button>
        <Button variant="outline" className="h-11 bg-card text-fg-heading" asChild>
          <Link to="/patient/health/timeline">
            <img src={timelineIconUrl} alt="" className="size-4.5" />
            Timeline
          </Link>
        </Button>
      </div>
    </div>
  );
}
