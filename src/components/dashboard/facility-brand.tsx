import hospitalIconUrl from "@/assets/svgs/hospital-01.svg";

/**
 * A facility's logo (a building without one) and name, heading its staff's sidebar. A long name
 * takes two lines, then ends in "…"; pointing at it shows it whole.
 */
export function FacilityBrand({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  return (
    <>
      <span className="grid size-10 shrink-0 place-content-center overflow-hidden rounded-lg border bg-card">
        {logoUrl ? (
          <img src={logoUrl} alt="" width={40} height={40} className="size-10 object-contain" />
        ) : (
          <img src={hospitalIconUrl} alt="" width={22} height={22} />
        )}
      </span>
      <span
        title={name}
        className="line-clamp-2 min-w-0 type-body-sm-tight-semibold wrap-anywhere text-fg-heading"
      >
        {name}
      </span>
    </>
  );
}
