import {
  ClockCounterClockwiseIcon,
  ShareNetworkIcon,
  ShieldWarningIcon,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { type Activity, activityQuery } from "@/features/patient/api/pending-settings";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { RecordList, SectionLabel } from "@/features/patient/components/patient-ui";
import { SettingRow } from "@/features/patient/components/setting-row";
import { SignInReviewDialog } from "@/features/patient/components/sign-in-review-dialog";
import { activityLine, activityTitle } from "@/features/patient/lib/settings";

/**
 * RECENT ACTIVITY: sign-ins (a new one opens its details, to confirm or secure the account) and
 * shares (open Sharing's access history). TODO(api): no account activity in the API yet.
 */
export function SettingsActivityCard() {
  const { data: activity, isError } = useQuery(activityQuery());
  const navigate = useNavigate();
  const [reviewing, setReviewing] = useState<Activity | null>(null);
  const items = activity ?? (isError ? [] : undefined);

  return (
    <section aria-label="Recent activity" className="flex flex-col gap-2">
      <SectionLabel>Recent activity</SectionLabel>
      {!items ? (
        <ListSkeleton rows={2} />
      ) : items.length === 0 ? (
        <div className="rounded-xl border bg-card">
          <PatientEmpty
            icon={<ClockCounterClockwiseIcon />}
            title="No recent activity"
            description="New sign-ins and shares of your record will show here."
          />
        </div>
      ) : (
        <RecordList label="Recent activity">
          {items.map((item) =>
            item.kind === "sign_in" ? (
              <SettingRow
                key={item.id}
                tone={item.isNew ? "error" : "neutral"}
                icon={<ShieldWarningIcon />}
                title={activityTitle(item)}
                detail={activityLine(item)}
                onClick={() => setReviewing(item)}
              />
            ) : (
              <SettingRow
                key={item.id}
                icon={<ShareNetworkIcon />}
                title={activityTitle(item)}
                detail={activityLine(item)}
                onClick={() =>
                  void navigate({ to: "/patient/sharing", search: { tab: "history" } })
                }
              />
            ),
          )}
        </RecordList>
      )}
      {reviewing && <SignInReviewDialog activity={reviewing} onClose={() => setReviewing(null)} />}
    </section>
  );
}
