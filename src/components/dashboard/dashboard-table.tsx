import { useId, type ReactNode } from "react";
import { EmptyState } from "@/components/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PersonAvatar } from "@/components/dashboard/person-avatar";
import { TableRowsSkeleton } from "@/components/dashboard/skeletons";
import { cn } from "@/lib/utils";

/**
 * A dashboard card's table: grey header row with rounded top corners, 12px text throughout.
 * `empty` replaces the rows (e.g. "No patients match …") with the shared empty state when it's
 * given (under `emptyTitle`, if any); `loading` shows skeleton rows (as many as `loadingRows`) until the first page arrives;
 * `compact` rows are 52px tall instead of 60px; `plainHeader` drops the grey header for lines
 * above and below it.
 *
 * Columns have fixed widths except the one without a width class, which takes the rest. To fit
 * narrow cards, give a column `hidden @lg:table-cell` (etc.) — on its header via `columns` and on
 * its cells — so it only shows once the card (a `@container`) is wide enough.
 *
 * On a phone each row is a card instead (see the end of index.css): the first column is its title,
 * a `hideLabel` column (row actions) runs along the bottom, a `header` column (a checkbox) sits in
 * the top corner, and every other cell shows under its column's label.
 */
export function DashboardTable({
  columns,
  empty,
  emptyTitle,
  loading = false,
  loadingRows = 5,
  compact,
  plainHeader,
  className,
  children,
}: {
  /**
   * `hideLabel` keeps the label for screen readers only, e.g. for a column of row actions;
   * `header` replaces it with something else, like a select-all checkbox.
   */
  columns: { label: string; hideLabel?: boolean; header?: ReactNode; className?: string }[];
  empty?: ReactNode;
  emptyTitle?: string;
  loading?: boolean;
  loadingRows?: number;
  compact?: boolean;
  plainHeader?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    // Rounds the header's top corners whichever of its columns are showing.
    <div
      data-slot="dashboard-table"
      data-table={id}
      className={cn("mt-4 overflow-hidden", !plainHeader && "rounded-t-lg")}
    >
      <style>{phoneCardStyle(id, columns)}</style>
      <Table
        className={cn(
          "table-fixed type-caption text-fg-body [&_td:first-child]:pl-4",
          compact ? "[&_td]:py-2.5" : "[&_td]:py-3.5",
          className,
        )}
      >
        <TableHeader className={plainHeader ? "[&_tr]:border-y" : "[&_tr]:border-0"}>
          <TableRow className="hover:bg-transparent">
            {columns.map((column) => (
              <TableHead
                key={column.label}
                className={cn(
                  "type-caption text-fg-body first:pl-4",
                  plainHeader ? "bg-transparent" : "bg-line",
                  compact ? "h-8" : "h-9",
                  column.className,
                )}
              >
                {column.header ??
                  (column.hideLabel ? (
                    <span className="sr-only">{column.label}</span>
                  ) : (
                    column.label
                  ))}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody aria-busy={(loading && !empty) || undefined}>
          {empty ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={columns.length} className="py-2! whitespace-normal">
                <EmptyState compact title={emptyTitle} description={empty} />
              </TableCell>
            </TableRow>
          ) : loading ? (
            <TableRowsSkeleton columns={columns} rows={loadingRows} />
          ) : (
            children
          )}
        </TableBody>
      </Table>
    </div>
  );
}

/**
 * Where each cell goes on a phone's card (the shared card styles are in index.css): the title
 * and row actions take the whole width, a checkbox column sits in the top corner, and the other
 * cells get their column's name above them.
 */
function phoneCardStyle(
  id: string,
  columns: { label: string; hideLabel?: boolean; header?: ReactNode }[],
) {
  const control = columns.findIndex((column) => column.header !== undefined);
  const title = columns.findIndex((column) => column.header === undefined && !column.hideLabel);
  const cell = (index: number) => `[data-table="${id}"] tbody td:nth-child(${index + 1})`;
  const rules = columns.map((column, index) => {
    if (index === control) return `${cell(index)}{position:absolute;top:1rem;right:0}`;
    if (index === title)
      return `${cell(index)}{grid-column:1/-1${control >= 0 ? ";margin-right:2rem" : ""}}`;
    if (column.hideLabel) return `${cell(index)}{grid-column:1/-1}`;
    return `${cell(index)}{--cell-label:${JSON.stringify(column.label)}}`;
  });
  return `@media (width < 40rem){${rules.join("")}}`;
}

/**
 * A person's avatar, name and one line about them (e.g. their HIN), for a table cell; `badge`
 * sits after the name (e.g. "Admin").
 */
export function PersonCell({
  name,
  avatarUrl,
  detail,
  badge,
}: {
  name: string;
  avatarUrl: string | null;
  detail: ReactNode;
  badge?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <PersonAvatar name={name} src={avatarUrl} />
      {/* Long names and emails end in "…" rather than spilling into the next column. */}
      <div className="flex min-w-0 flex-col">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-fg-heading">{name}</span>
          {badge}
        </span>
        <span className="truncate text-fg-caption">{detail}</span>
      </div>
    </div>
  );
}
