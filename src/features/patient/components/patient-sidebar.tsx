import appointmentIconUrl from "@/assets/svgs/appointment.svg";
import billsIconUrl from "@/assets/svgs/bills.svg";
import healthPatientIconUrl from "@/assets/svgs/health-patient.svg";
import homeIconUrl from "@/assets/svgs/home.svg";
import messagesIconUrl from "@/assets/svgs/messages.svg";
import proxyIconUrl from "@/assets/svgs/proxy.svg";
import settingsIconUrl from "@/assets/svgs/settings.svg";
import sharingIconUrl from "@/assets/svgs/sharing.svg";
import { FlagIcon, NotebookIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import {
  DashboardSidebar,
  type NavGroup,
  type NavItem,
} from "@/components/dashboard/dashboard-sidebar";
import { conversationsQuery } from "@/features/messaging/api/messaging";
import { unreadCount } from "@/features/messaging/lib/messages";
import { useLifeStage } from "@/features/patient/lib/use-life-stage";

const bills: NavItem = { to: "/patient/bills", label: "Bills & payments", icon: billsIconUrl };
const manage: NavGroup = {
  label: "Manage",
  items: [
    { to: "/patient/family", label: "Family & proxy", icon: proxyIconUrl },
    { to: "/patient/sharing", label: "Sharing & privacy", icon: sharingIconUrl },
  ],
};
const privacy: NavGroup = {
  label: "Privacy",
  items: [
    { to: "/patient/private-visits", label: "Private visits", icon: NotebookIcon },
    { to: "/patient/record-access", label: "Record access", icon: sharingIconUrl },
  ],
};

/**
 * The patient side's navigation. A teen whose guardian still looks after them has their privacy
 * pages instead of bills, family and sharing.
 */
export function PatientSidebar() {
  // The Messages badge: refreshed on a push, when the tab comes back, and every minute.
  const { data: conversations = [] } = useQuery({
    ...conversationsQuery("patient"),
    refetchInterval: 60_000,
  });
  const teen = useLifeStage()?.stage === "teen";
  const groups: NavGroup[] = [
    {
      label: "",
      items: [
        { to: "/patient", label: "Home", icon: homeIconUrl },
        { to: "/patient/health", label: "Health", icon: healthPatientIconUrl },
        { to: "/patient/appointments", label: "Appointments", icon: appointmentIconUrl },
        {
          to: "/patient/messages",
          label: "Messages",
          icon: messagesIconUrl,
          badge: unreadCount(conversations),
        },
        ...(teen ? [] : [bills]),
      ],
    },
    teen ? privacy : manage,
  ];
  return (
    <DashboardSidebar
      home="/patient"
      groups={groups}
      help="/patient/help"
      // A teen's Settings are in the menu under their picture.
      footerItems={
        teen ? [] : [{ to: "/patient/settings", label: "Settings", icon: settingsIconUrl }]
      }
      helpItems={
        teen ? [{ to: "/patient/help/report", label: "Report a problem", icon: FlagIcon }] : []
      }
    />
  );
}
