import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { newTicketCountQuery } from "@/features/support-desk/api/pending-desk";
import { DeskSidebar } from "@/features/support-desk/components/desk-sidebar";
import { DeskTopBar } from "@/features/support-desk/components/desk-top-bar";
import { patientReportCountQuery } from "@/features/support-reports/api/reports";
import { requireDashboard } from "@/lib/auth-guards";

/** DocuHealth's support desk (admin.<domain>/support): hospitals' tickets and patients' reports. */
export const Route = createFileRoute("/admin/support")({
  beforeLoad: () => requireDashboard("/admin/support"),
  component: SupportDeskLayout,
});

function SupportDeskLayout() {
  const { data: newTickets } = useQuery(newTicketCountQuery());
  const { data: newReports } = useQuery(patientReportCountQuery("sent"));
  return (
    <SidebarProvider>
      <DeskSidebar newTickets={newTickets} newReports={newReports} />
      <SidebarInset className="min-w-0 bg-background">
        <DeskTopBar />
        <div className="flex-1 p-4 sm:p-8">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
