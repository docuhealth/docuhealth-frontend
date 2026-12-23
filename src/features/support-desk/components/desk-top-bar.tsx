import { HeadsetIcon } from "@phosphor-icons/react";
import { useMatch } from "@tanstack/react-router";
import { DashboardTopBar } from "@/components/dashboard/dashboard-top-bar";
import { isDocuHealthAdmin, useAuthStore } from "@/stores/auth-store";

/** The support desk's top bar; a ticket or a hospital links back to its list instead of the name. */
export function DeskTopBar() {
  const session = useAuthStore((state) => state.session);
  const onTicket = useMatch({ from: "/support/_desk/tickets/$ticketId", shouldThrow: false });
  const onHospital = useMatch({ from: "/support/_desk/hospitals/$hospitalId", shouldThrow: false });
  return (
    <DashboardTopBar
      hospitalName="DocuHealth Support Desk"
      icon={<HeadsetIcon />}
      user={{
        name: session?.user.name ?? "DocuHealth Support",
        email: session?.user.email ?? "",
        avatarUrl: null,
        role: isDocuHealthAdmin(session) ? "admin" : "support",
      }}
      unreadNotifications={0}
      back={
        onTicket
          ? { to: "/support/tickets", label: "Back to Tickets" }
          : onHospital
            ? { to: "/support/hospitals", label: "Back to Hospitals" }
            : undefined
      }
      settings="/support/settings"
    />
  );
}
