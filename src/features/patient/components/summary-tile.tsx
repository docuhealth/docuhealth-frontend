import { cn } from "@/lib/utils";

/**
 * One fact in the Health page's summary (Blood group, Genotype ...); `alert` tints it red. With
 * `onOpen` it's a button (e.g. to show every recording). `unverified` adds "· Unverified".
 */
export function SummaryTile({
  icon,
  label,
  value,
  alert = false,
  unverified = false,
  onOpen,
}: {
  /** The fact's colored icon, an SVG's URL from `src/assets/svgs`. */
  icon: string;
  label: string;
  value: string | null;
  alert?: boolean;
  unverified?: boolean;
  onOpen?: () => void;
}) {
  const className = cn(
    "flex items-center gap-3 rounded-lg p-4 text-left",
    alert ? "bg-error-100" : "bg-brand-50",
    onOpen &&
      "transition-colors hover:brightness-95 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
  );
  const body = (
    <>
      <img src={icon} alt="" className="size-5 shrink-0" />
      <span className="flex min-w-0 flex-col">
        <span className="type-body-sm-medium text-fg-heading">{label}</span>
        <span className={cn("truncate type-caption", alert ? "text-error-500" : "text-primary")}>
          {value ?? "No record"}
          {value && unverified && <span className="text-warning-700"> · Unverified</span>}
        </span>
      </span>
    </>
  );
  return onOpen ? (
    <button type="button" onClick={onOpen} className={className}>
      {body}
    </button>
  ) : (
    <div className={className}>{body}</div>
  );
}
