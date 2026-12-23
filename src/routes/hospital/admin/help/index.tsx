import { createFileRoute } from "@tanstack/react-router";
import { SupportTickets } from "@/features/hospital-admin/components/support-tickets";

export const Route = createFileRoute("/hospital/admin/help/")({
  component: HelpPage,
});

function HelpPage() {
  return (
    <>
      <title>Help & Support · DocuHealth</title>
      <SupportTickets />
    </>
  );
}
