import { createFileRoute } from "@tanstack/react-router";
import { DeskOverview } from "@/features/support-desk/components/desk-overview";
import { firstName } from "@/lib/format";
import { useAuthStore } from "@/stores/auth-store";

export const Route = createFileRoute("/support/_desk/")({
  component: OverviewPage,
});

function OverviewPage() {
  const name = useAuthStore((state) => state.session?.user.name);
  return (
    <>
      <title>Overview · Support desk · DocuHealth</title>
      {/* An account with no name goes by its email, which isn't something to greet. */}
      <DeskOverview name={name && !name.includes("@") ? firstName(name) : null} />
    </>
  );
}
