import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { SettingsPage } from "@/features/patient/components/settings-page";
import { settingsTabs } from "@/features/patient/lib/settings";

export const Route = createFileRoute("/patient/settings")({
  // The open tab; "Account" when absent.
  validateSearch: z.object({ tab: z.enum(settingsTabs).optional().catch(undefined) }),
  component: Page,
});

function Page() {
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <SettingsPage
      tab={tab ?? "account"}
      onTab={(next) => void navigate({ search: next === "account" ? {} : { tab: next } })}
    />
  );
}
