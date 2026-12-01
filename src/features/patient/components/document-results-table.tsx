import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tag } from "@/features/patient/components/tag";
import {
  flagTag,
  rangeLabel,
  type ResultValue,
  valueWithUnit,
} from "@/features/patient/lib/results";
import { cn } from "@/lib/utils";

/**
 * A lab document's values as the lab prints them: test, result and normal range, with a value
 * outside its range in red and tagged Low or High.
 */
export function DocumentResultsTable({ values }: { values: ResultValue[] }) {
  return (
    <div className="overflow-hidden rounded-lg border">
      <Table>
        <TableHeader className="bg-surface">
          <TableRow className="hover:bg-transparent">
            <TableHead className="px-3 type-caption-medium text-fg-caption">Test</TableHead>
            <TableHead className="px-3 type-caption-medium text-fg-caption">Result</TableHead>
            <TableHead className="px-3 type-caption-medium text-fg-caption">Normal range</TableHead>
            <TableHead className="px-3">
              <span className="sr-only">Flag</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {values.map((value) => {
            const outside = value.flag !== "normal";
            return (
              <TableRow key={value.id} className="hover:bg-transparent">
                <TableCell className="px-3 py-3 type-body-sm-regular text-fg-body">
                  {value.name}
                </TableCell>
                <TableCell
                  className={cn(
                    "px-3 py-3 type-body-sm-tight-semibold",
                    outside ? "text-error-500" : "text-fg-heading",
                  )}
                >
                  {valueWithUnit(value)}
                </TableCell>
                <TableCell className="px-3 py-3 type-body-sm-regular text-fg-body">
                  {rangeLabel(value) ?? "—"}
                </TableCell>
                <TableCell className="px-3 py-3 text-right">
                  {outside && (
                    <Tag tone={flagTag(value.flag).tone}>{flagTag(value.flag).label}</Tag>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
