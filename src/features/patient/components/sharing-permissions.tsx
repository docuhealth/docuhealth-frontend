import {
  ClockCounterClockwiseIcon,
  EyeIcon,
  ShareNetworkIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { RecordList, RecordRow } from "@/features/patient/components/patient-ui";

/**
 * "Sharing & permissions": the patient's shares, proxies, access history and revoked
 * permissions, each with a line about it (`null` while it loads) and opening its page.
 */
export function SharingPermissions({
  shares,
  proxies,
  history,
  revoked,
}: {
  shares: string | null;
  proxies: string | null;
  history: string | null;
  revoked: string | null;
}) {
  return (
    <RecordList label="Sharing and permissions">
      <RecordRow
        icon={<ShareNetworkIcon />}
        title="Your shares"
        meta={shares}
        to="/patient/sharing/shares"
      />
      <RecordRow icon={<UsersIcon />} title="Proxy access" meta={proxies} to="/patient/family" />
      <RecordRow
        icon={<EyeIcon />}
        title="Access history"
        meta={history}
        to="/patient/sharing/$tab"
        params={{ tab: "history" }}
      />
      <RecordRow
        icon={<ClockCounterClockwiseIcon />}
        title="Revoked permissions"
        meta={revoked}
        to="/patient/sharing/revoked"
      />
    </RecordList>
  );
}
