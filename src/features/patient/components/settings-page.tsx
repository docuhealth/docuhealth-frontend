import { ScrollPill } from "@/components/dashboard/scroll-pill";
import { useScrollPill } from "@/hooks/use-scroll-pill";
import { PageHeading } from "@/features/patient/components/page-heading";
import { Segments } from "@/features/patient/components/patient-ui";
import { SettingsAccountTab } from "@/features/patient/components/settings-account-tab";
import { SettingsLanguageTab } from "@/features/patient/components/settings-language-tab";
import { SettingsNotificationsTab } from "@/features/patient/components/settings-notifications-tab";
import { SettingsSecurityTab } from "@/features/patient/components/settings-security-tab";
import { SettingsSubscriptionTab } from "@/features/patient/components/settings-subscription-tab";
import type { SettingsTab } from "@/features/patient/lib/settings";

/** Settings: the account, the DocuHealth plan, security and devices, notifications and language, one tab each. */
export function SettingsPage({
  tab,
  onTab,
}: {
  tab: SettingsTab;
  onTab: (tab: SettingsTab) => void;
}) {
  const { watch, shown } = useScrollPill();
  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Settings" subtitle="Manage your account and preferences" />
      {/* Five tabs don't fit a phone's width: they scroll sideways there. */}
      <div>
        <div ref={watch} className="no-scrollbar overflow-x-auto">
          <Segments
            label="Settings"
            value={tab}
            onChange={onTab}
            options={[
              { value: "account", label: "Account" },
              { value: "subscription", label: "Subscription" },
              { value: "security", label: "Security & devices" },
              { value: "notifications", label: "Notifications" },
              { value: "language", label: "Language" },
            ]}
          />
        </div>
        <ScrollPill shown={shown} />
      </div>
      {tab === "account" && <SettingsAccountTab />}
      {tab === "subscription" && <SettingsSubscriptionTab />}
      {tab === "security" && <SettingsSecurityTab />}
      {tab === "notifications" && <SettingsNotificationsTab />}
      {tab === "language" && <SettingsLanguageTab />}
    </div>
  );
}
