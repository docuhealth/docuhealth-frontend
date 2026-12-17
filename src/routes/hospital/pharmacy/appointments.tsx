import { createFileRoute } from "@tanstack/react-router";
import { EmptyState } from "@/components/empty-state";

export const Route = createFileRoute("/hospital/pharmacy/appointments")({
  component: AppointmentsPage,
});

// TODO(api): since the 15 Dec appointments handoff the hospital's appointment routes are for its
// own staff only, and pharmacies have no routes of their own (a pharmacist gets a 403 on all of
// them). See docs/backend-gaps-v2-migration.md.
function AppointmentsPage() {
  return (
    <>
      <title>Appointments · DocuHealth</title>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-0.5">
          <h1 className="type-h4">Appointments</h1>
          <p className="type-body-sm-regular text-fg-caption">The visits booked with you.</p>
        </div>
        <section className="rounded-xl border bg-card p-4">
          <EmptyState description="Appointments aren’t available for pharmacies yet." />
        </section>
      </div>
    </>
  );
}
