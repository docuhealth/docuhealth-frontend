import appointmentIconUrl from "@/assets/svgs/appointment.svg";
import dashboardIconUrl from "@/assets/svgs/dashboard.svg";
import reportsIconUrl from "@/assets/svgs/documents.svg";
import healthIconUrl from "@/assets/svgs/health.svg";
import messagesIconUrl from "@/assets/svgs/messages.svg";
import scanIconUrl from "@/assets/svgs/scan.svg";
import settingsIconUrl from "@/assets/svgs/settings.svg";
import sharingIconUrl from "@/assets/svgs/sharing.svg";
import {
  DashboardSidebar,
  type NavGroup,
  type NavItem,
} from "@/components/dashboard/dashboard-sidebar";
import { useIsFacilityAdmin } from "@/stores/auth-store";

/** The radiologist dashboard's navigation. */
export function RadiologistSidebar({
  facility,
  unreadMessages,
}: {
  facility: { name: string; logoUrl: string | null };
  unreadMessages: number;
}) {
  // The unit's admin also answers patients' reports.
  const admin = useIsFacilityAdmin();
  const patientReports: NavItem = {
    to: "/hospital/radiologist/patient-reports",
    label: "Patient reports",
    icon: reportsIconUrl,
  };
  const groups: NavGroup[] = [
    {
      label: "General",
      items: [
        { to: "/hospital/radiologist", label: "Overview", icon: dashboardIconUrl },
        { to: "/hospital/radiologist/scan-orders", label: "Scan orders", icon: scanIconUrl },
        {
          to: "/hospital/radiologist/appointments",
          label: "Appointments",
          icon: appointmentIconUrl,
        },
      ],
    },
    {
      label: "Communication",
      items: [
        {
          to: "/hospital/radiologist/messages",
          label: "Messages",
          icon: messagesIconUrl,
          badge: unreadMessages,
        },
      ],
    },
    {
      label: "Management",
      items: [
        ...(admin ? [patientReports] : []),
        { to: "/hospital/radiologist/shared", label: "Shared with me", icon: sharingIconUrl },
        { to: "/hospital/radiologist/personnel", label: "Health personnel", icon: healthIconUrl },
        { to: "/hospital/radiologist/settings", label: "Settings", icon: settingsIconUrl },
      ],
    },
  ];

  return (
    <DashboardSidebar
      home="/hospital/radiologist"
      facility={facility}
      groups={groups}
      help="/hospital/radiologist/help"
    />
  );
}
