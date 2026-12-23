import admissionIconUrl from "@/assets/svgs/admission.svg";
import appointmentIconUrl from "@/assets/svgs/appointment.svg";
import dashboardIconUrl from "@/assets/svgs/dashboard.svg";
import healthIconUrl from "@/assets/svgs/health.svg";
import messagesIconUrl from "@/assets/svgs/messages.svg";
import settingsIconUrl from "@/assets/svgs/settings.svg";
import { DashboardSidebar, type NavGroup } from "@/components/dashboard/dashboard-sidebar";

/** The receptionist dashboard's navigation. */
export function ReceptionistSidebar({
  facility,
  unreadMessages,
}: {
  facility: { name: string; logoUrl: string | null };
  unreadMessages: number;
}) {
  const groups: NavGroup[] = [
    {
      label: "General",
      items: [
        { to: "/hospital/receptionist", label: "Dashboard", icon: dashboardIconUrl },
        {
          to: "/hospital/receptionist/appointments",
          label: "Appointments",
          icon: appointmentIconUrl,
        },
        {
          to: "/hospital/receptionist/admissions",
          label: "Admissions",
          icon: admissionIconUrl,
        },
      ],
    },
    {
      label: "Communication",
      items: [
        {
          to: "/hospital/receptionist/messages",
          label: "Messages",
          icon: messagesIconUrl,
          badge: unreadMessages,
        },
      ],
    },
    {
      label: "Management",
      items: [
        {
          to: "/hospital/receptionist/personnel",
          label: "Health personnel",
          icon: healthIconUrl,
        },
        { to: "/hospital/receptionist/settings", label: "Settings", icon: settingsIconUrl },
      ],
    },
  ];

  return (
    <DashboardSidebar
      home="/hospital/receptionist"
      facility={facility}
      groups={groups}
      help="/hospital/receptionist/help"
    />
  );
}
