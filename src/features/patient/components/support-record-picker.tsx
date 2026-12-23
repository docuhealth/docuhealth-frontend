import { FileTextIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { SearchField } from "@/components/dashboard/search-field";
import { Button } from "@/components/ui/button";
import type { ReportableRecord } from "@/features/patient/lib/tickets";
import { cn } from "@/lib/utils";

/**
 * "Which record?": a card showing the chosen record (or "Choose a record"), which opens a
 * searchable list of the records on their timeline, and their personal details.
 */
export function SupportRecordPicker({
  id,
  records,
  loading,
  value,
  onChange,
  invalid,
}: {
  id: string;
  records: ReportableRecord[];
  /** More are still on their way. */
  loading?: boolean;
  value: string;
  onChange: (id: string) => void;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const chosen = records.find((record) => record.id === value);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = records.filter((record) => {
    const text = `${record.name} ${record.detail}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });

  return (
    <div
      id={id}
      className={cn(
        "flex flex-col rounded-xl border bg-card",
        invalid && !chosen && "border-destructive",
      )}
    >
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="grid size-10 shrink-0 place-content-center rounded-md bg-surface text-fg-body">
          {chosen ? <FileTextIcon className="size-5" /> : <UploadSimpleIcon className="size-5" />}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate type-body-sm-medium text-fg-heading">
            {chosen ? chosen.name : "Choose a record"}
          </span>
          <span className="truncate type-caption text-fg-caption">
            {chosen ? chosen.detail : "Lab result, medicine, scan, visit or your details"}
          </span>
        </span>
        <Button
          type="button"
          variant="link"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="px-0 type-body-sm-medium"
        >
          {open ? "Close" : chosen ? "Change" : "Choose"}
        </Button>
      </div>
      {open && (
        <div className="flex flex-col gap-2 border-t px-4 py-3">
          <SearchField
            label="Search your records"
            placeholder="Search your records"
            value={query}
            onChange={setQuery}
            className="sm:w-full"
          />
          {shown.length > 0 ? (
            <ul aria-label="Your records" className="flex max-h-60 flex-col overflow-y-auto">
              {shown.map((record) => (
                <li key={record.id}>
                  <button
                    type="button"
                    aria-pressed={record.id === value}
                    onClick={() => {
                      onChange(record.id);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex w-full flex-col rounded-md px-2 py-2 text-left transition-colors hover:bg-surface",
                      record.id === value && "bg-brand-50",
                    )}
                  >
                    <span className="type-body-sm-medium text-fg-heading">{record.name}</span>
                    <span className="type-caption text-fg-caption">{record.detail}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-2 type-caption text-fg-caption">
              {loading
                ? "Loading your records…"
                : records.length > 0
                  ? "No records match."
                  : "No records yet."}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
