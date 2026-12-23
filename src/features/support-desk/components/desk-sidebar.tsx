import { TicketIcon } from "@phosphor-icons/react";
import dashboardIconUrl from "@/assets/svgs/dashboard.svg";
import reportsIconUrl from "@/assets/svgs/documents.svg";
import hospitalIconUrl from "@/assets/svgs/hospital-01.svg";
import settingsIconUrl from "@/assets/svgs/settings.svg";
import { DashboardSidebar, type NavGroup } from "@/components/dashboard/dashboard-sidebar";

/** The support desk's navigation, with how many tickets and patients' reports nobody has started on. */
export function DeskSidebar({
  newTickets,
  newReports,
}: {
  newTickets?: number;
  newReports?: number;
}) {
  const groups: NavGroup[] = [
    {
      label: "General",
      items: [
        { to: "/admin/support", label: "Overview", icon: dashboardIconUrl },
        { to: "/admin/support/tickets", label: "Tickets", icon: TicketIcon, badge: newTickets },
        { to: "/admin/support/hospitals", label: "Hospitals", icon: hospitalIconUrl },
        {
          to: "/admin/support/patient-reports",
          label: "Patient reports",
          icon: reportsIconUrl,
          badge: newReports,
        },
      ],
    },
    {
      label: "Account",
      items: [{ to: "/admin/support/settings", label: "Settings", icon: settingsIconUrl }],
    },
  ];
  return <DashboardSidebar home="/admin/support" groups={groups} />;
}
