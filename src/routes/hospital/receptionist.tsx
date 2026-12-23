import { useSuspenseQuery } from "@tanstack/react-query";
import { StaffPushListener } from "@/features/messaging/components/staff-push-listener";
import { useUnreadMessages } from "@/features/messaging/lib/use-unread-messages";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { receptionistProfileQuery } from "@/features/receptionist/api/queries";
import { ReceptionistSidebar } from "@/features/receptionist/components/receptionist-sidebar";
import { ReceptionistTopBar } from "@/features/receptionist/components/receptionist-top-bar";
import { requireDashboard } from "@/lib/auth-guards";

/** The receptionist dashboard: sidebar, top bar and the current page. */
export const Route = createFileRoute("/hospital/receptionist")({
  beforeLoad: () => requireDashboard("/hospital/receptionist"),
  loader: ({ context }) => context.queryClient.ensureQueryData(receptionistProfileQuery()),
  component: ReceptionistLayout,
});

function ReceptionistLayout() {
  const { data: profile } = useSuspenseQuery(receptionistProfileQuery());
  const unread = useUnreadMessages("staff");

  return (
    <SidebarProvider>
      <StaffPushListener />
      <ReceptionistSidebar facility={profile.hospital} unreadMessages={unread} />
      <SidebarInset className="min-w-0 bg-background">
        <ReceptionistTopBar profile={profile} />
        <div className="flex-1 p-4 sm:p-8">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
