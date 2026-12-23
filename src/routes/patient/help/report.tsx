import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import {
  type ProblemKind,
  ReportProblemPage,
} from "@/features/patient/components/report-problem-page";

/** `?report=app|record|access|payment` opens that report's dialog; `&access=<id>` picks the access. */
const kinds = {
  app: "problem",
  record: "incorrect_information",
  access: "unknown_access",
  payment: "payment_not_showing",
} as const;
type ReportParam = keyof typeof kinds;
const params = Object.fromEntries(
  Object.entries(kinds).map(([param, kind]) => [kind, param]),
) as Record<ProblemKind, ReportParam>;

export const Route = createFileRoute("/patient/help/report")({
  validateSearch: z.object({
    report: z.enum(["app", "record", "access", "payment"]).optional().catch(undefined),
    access: z.string().optional().catch(undefined),
  }),
  component: Page,
});

function Page() {
  const { report, access } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <ReportProblemPage
      opened={report ? kinds[report] : null}
      accessId={access}
      onOpen={(kind) =>
        void navigate({ search: kind ? { report: params[kind] } : {}, replace: !kind })
      }
    />
  );
}
