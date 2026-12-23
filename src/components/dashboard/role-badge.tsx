import {
  FlaskIcon,
  HeadsetIcon,
  HeartbeatIcon,
  type Icon,
  PillIcon,
  ScanIcon,
  ShieldStarIcon,
  StethoscopeIcon,
} from "@phosphor-icons/react";
import { type StaffRole, staffRoleLabels } from "@/lib/staff-profile";
import { cn } from "@/lib/utils";

/** Everyone with a dashboard: a facility's staff and admins, and DocuHealth's support desk. */
export type BadgeRole = StaffRole | "admin" | "support";

/** Each role's own color and icon, so a portal is known at a glance. */
const looks: Record<BadgeRole, { label: string; icon: Icon; color: string }> = {
  doctor: { label: staffRoleLabels.doctor, icon: StethoscopeIcon, color: "bg-primary" },
  nurse: { label: staffRoleLabels.nurse, icon: HeartbeatIcon, color: "bg-success-700" },
  receptionist: { label: staffRoleLabels.receptionist, icon: HeadsetIcon, color: "bg-purple-500" },
  lab_scientist: { label: staffRoleLabels.lab_scientist, icon: FlaskIcon, color: "bg-info-700" },
  pharmacist: { label: staffRoleLabels.pharmacist, icon: PillIcon, color: "bg-warning-700" },
  radiologist: { label: staffRoleLabels.radiologist, icon: ScanIcon, color: "bg-info-600" },
  radiographer: { label: staffRoleLabels.radiographer, icon: ScanIcon, color: "bg-info-600" },
  admin: { label: "Administrator", icon: ShieldStarIcon, color: "bg-fg-heading" },
  support: { label: "Support", icon: HeadsetIcon, color: "bg-info-700" },
};

/** A staff member's role as a solid badge in its own color; `null` is a facility's own admin. */
export function RoleBadge({
  staffRole,
  size = "sm",
  className,
}: {
  staffRole: BadgeRole | null;
  /** `md` for a page's header, e.g. Settings. */
  size?: "sm" | "md";
  className?: string;
}) {
  const { label, icon: RoleIcon, color } = looks[staffRole ?? "admin"];
  return (
    <span
      className={cn(
        "inline-flex w-fit shrink-0 items-center rounded-md whitespace-nowrap text-white",
        size === "md"
          ? "gap-1.5 px-2.5 py-1 type-body-sm-tight-semibold"
          : "gap-1 px-2 py-0.5 type-caption-semibold",
        color,
        className,
      )}
    >
      <RoleIcon aria-hidden weight="fill" className={size === "md" ? "size-4" : "size-3.5"} />
      {label}
    </span>
  );
}
