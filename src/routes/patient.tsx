import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { PatientShell } from "@/features/patient/components/patient-shell";
import { requireDashboard } from "@/lib/auth-guards";

/** The patient's dashboard (main site): sidebar, top bar and the current page. */
export const Route = createFileRoute("/patient")({
  beforeLoad: () => requireDashboard("/patient"),
  component: PatientLayout,
});

function PatientLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  return (
    <PatientShell pathname={pathname}>
      <Outlet />
    </PatientShell>
  );
}
