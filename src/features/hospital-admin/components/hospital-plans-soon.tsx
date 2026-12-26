import { EmptyState } from "@/components/empty-state";
import { ADMIN_EMAIL } from "@/lib/support";

/** In place of the plans until hospitals can subscribe: who to ask about them. */
export function HospitalPlansSoon() {
  return (
    <EmptyState
      title="Coming soon"
      description={
        <>
          Contact{" "}
          <a href={`mailto:${ADMIN_EMAIL}`} className="text-primary underline">
            {ADMIN_EMAIL}
          </a>{" "}
          for more details.
        </>
      }
    />
  );
}
