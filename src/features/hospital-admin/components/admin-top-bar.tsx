import { useMatch } from "@tanstack/react-router";
import { DashboardTopBar } from "@/components/dashboard/dashboard-top-bar";
import type { HospitalProfile } from "@/features/hospital-admin/api/schemas";

/** The admin dashboard's top bar; a profile or ticket page links back to its list instead of the name. */
export function AdminTopBar({ profile }: { profile: HospitalProfile }) {
  const onStaffProfile = useMatch({
    from: "/hospital/admin/staff/$staffId",
    shouldThrow: false,
  });
  const onPatientProfile = useMatch({
    from: "/hospital/admin/patients/$patientId",
    shouldThrow: false,
  });
  const onTicket = useMatch({ from: "/hospital/admin/help/$ticketId", shouldThrow: false });
  const { admin } = profile;

  return (
    <DashboardTopBar
      hospitalName={profile.name}
      hospitalLogoUrl={profile.logoUrl}
      user={{
        name: `${admin.firstName} ${admin.lastName}`,
        email: admin.email,
        avatarUrl: admin.avatarUrl,
        role: "admin",
      }}
      unreadNotifications={profile.unreadNotifications}
      back={
        onStaffProfile
          ? { to: "/hospital/admin/staff", label: "Back to Staff Mgt." }
          : onPatientProfile
            ? { to: "/hospital/admin/patients", label: "Back to Patient Mgt." }
            : onTicket
              ? { to: "/hospital/admin/help", label: "Back to Help & Support" }
              : undefined
      }
      settings="/hospital/admin/settings"
    />
  );
}
