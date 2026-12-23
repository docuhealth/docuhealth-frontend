import { initials } from "@/lib/format";
import type { ReportProvider as Provider } from "@/lib/report-logo";

/** An official report's heading: the hospital's logo (its initials without one), name and email. */
export function ReportProvider({ provider, logo }: { provider: Provider; logo: string | null }) {
  return (
    <div className="flex min-w-0 items-center gap-3.5">
      <span className="grid size-14 shrink-0 place-content-center overflow-hidden rounded-2xl bg-card type-h4 text-primary">
        {logo ? (
          <img src={logo} alt="" className="size-14 object-contain p-1" />
        ) : (
          initials(provider.name)
        )}
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="type-h3 text-primary-foreground">{provider.name}</p>
        {provider.email && (
          <p className="type-caption text-primary-foreground/75">{provider.email}</p>
        )}
      </div>
    </div>
  );
}
