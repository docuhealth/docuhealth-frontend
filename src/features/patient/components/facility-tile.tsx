import { facilityInitials } from "@/features/patient/lib/facilities";
import { cn } from "@/lib/utils";

/** A facility's photo, or its initials on a green tint when it has none (`lg` for a header). */
export function FacilityTile({
  name,
  photoUrl,
  size = "md",
}: {
  name: string;
  photoUrl: string | null;
  size?: "md" | "lg";
}) {
  const box = size === "lg" ? "size-11" : "size-9";
  return photoUrl ? (
    <img src={photoUrl} alt="" className={cn(box, "shrink-0 rounded-md object-cover")} />
  ) : (
    <span
      aria-hidden
      className={cn(
        box,
        "grid shrink-0 place-content-center rounded-md bg-success-100 type-caption-semibold text-success-700",
      )}
    >
      {facilityInitials(name)}
    </span>
  );
}
