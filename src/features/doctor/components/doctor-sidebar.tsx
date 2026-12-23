import admissionIconUrl from "@/assets/svgs/admission.svg";
import appointmentIconUrl from "@/assets/svgs/appointment.svg";
import dashboardIconUrl from "@/assets/svgs/dashboard.svg";
import healthIconUrl from "@/assets/svgs/health.svg";
import labIconUrl from "@/assets/svgs/lab.svg";
import messagesIconUrl from "@/assets/svgs/messages.svg";
import patientIconUrl from "@/assets/svgs/patient.svg";
import settingsIconUrl from "@/assets/svgs/settings.svg";
import staffIconUrl from "@/assets/svgs/staff.svg";
import sharingIconUrl from "@/assets/svgs/sharing.svg";
import { DashboardSidebar, type NavGroup } from "@/components/dashboard/dashboard-sidebar";

/** The doctor dashboard's navigation. */
export function DoctorSidebar({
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
        { to: "/hospital/doctor", label: "Overview", icon: dashboardIconUrl },
        { to: "/hospital/doctor/encounters", label: "Doctor Encounter", icon: staffIconUrl },
        { to: "/hospital/doctor/handovers", label: "Handover notes", icon: admissionIconUrl },
        { to: "/hospital/doctor/results", label: "Results", icon: labIconUrl },
        { to: "/hospital/doctor/patients", label: "Patient Mgt.", icon: patientIconUrl },
        { to: "/hospital/doctor/appointments", label: "Appointments", icon: appointmentIconUrl },
      ],
    },
    {
      label: "Communication",
      items: [
        {
          to: "/hospital/doctor/messages",
          label: "Messages",
          icon: messagesIconUrl,
          badge: unreadMessages,
        },
      ],
    },
    {
      label: "Management",
      items: [
        { to: "/hospital/doctor/shared", label: "Shared with me", icon: sharingIconUrl },
        { to: "/hospital/doctor/personnel", label: "Health personnel", icon: healthIconUrl },
        { to: "/hospital/doctor/settings", label: "Settings", icon: settingsIconUrl },
      ],
    },
  ];

  return (
    <DashboardSidebar
      home="/hospital/doctor"
      facility={facility}
      groups={groups}
      help="/hospital/doctor/help"
    />
  );
}
