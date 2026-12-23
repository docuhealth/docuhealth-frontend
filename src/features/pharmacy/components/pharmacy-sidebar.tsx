import appointmentIconUrl from "@/assets/svgs/appointment.svg";
import dashboardIconUrl from "@/assets/svgs/dashboard.svg";
import reportsIconUrl from "@/assets/svgs/documents.svg";
import healthIconUrl from "@/assets/svgs/health.svg";
import messagesIconUrl from "@/assets/svgs/messages.svg";
import prescriptionIconUrl from "@/assets/svgs/prescription.svg";
import settingsIconUrl from "@/assets/svgs/settings.svg";
import sharingIconUrl from "@/assets/svgs/sharing.svg";
import {
  DashboardSidebar,
  type NavGroup,
  type NavItem,
} from "@/components/dashboard/dashboard-sidebar";
import { useIsFacilityAdmin } from "@/stores/auth-store";

/** The pharmacy dashboard's navigation. */
export function PharmacySidebar({
  facility,
  unreadMessages,
}: {
  facility: { name: string; logoUrl: string | null };
  unreadMessages: number;
}) {
  // The pharmacy's admin also answers patients' reports.
  const admin = useIsFacilityAdmin();
  const patientReports: NavItem = {
    to: "/hospital/pharmacy/patient-reports",
    label: "Patient reports",
    icon: reportsIconUrl,
  };
  const groups: NavGroup[] = [
    {
      label: "General",
      items: [
        { to: "/hospital/pharmacy", label: "Overview", icon: dashboardIconUrl },
        {
          to: "/hospital/pharmacy/prescriptions",
          label: "Prescriptions",
          icon: prescriptionIconUrl,
        },
        { to: "/hospital/pharmacy/appointments", label: "Appointments", icon: appointmentIconUrl },
      ],
    },
    {
      label: "Communication",
      items: [
        {
          to: "/hospital/pharmacy/messages",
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
        { to: "/hospital/pharmacy/shared", label: "Shared with me", icon: sharingIconUrl },
        { to: "/hospital/pharmacy/personnel", label: "Health personnel", icon: healthIconUrl },
        { to: "/hospital/pharmacy/settings", label: "Settings", icon: settingsIconUrl },
      ],
    },
  ];

  return (
    <DashboardSidebar
      home="/hospital/pharmacy"
      facility={facility}
      groups={groups}
      help="/hospital/pharmacy/help"
    />
  );
}
