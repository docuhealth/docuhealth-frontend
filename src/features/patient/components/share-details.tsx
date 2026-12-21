import { ShareNetworkIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PersonAvatar } from "@/components/dashboard/person-avatar";
import { CardSkeleton } from "@/components/dashboard/skeletons";
import { Button } from "@/components/ui/button";
import { type Share, shareDetailsQuery } from "@/features/patient/api/sharing";
import { PageHeading, type PageHeadingValue } from "@/features/patient/components/page-heading";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { DetailRows, SectionLabel } from "@/features/patient/components/patient-ui";
import { ShareDialog } from "@/features/patient/components/share-dialog";
import { ShareEditDialog } from "@/features/patient/components/share-edit-dialog";
import { ShareReportLink } from "@/features/patient/components/share-report-link";
import { ShareStopDialog } from "@/features/patient/components/share-stop-dialog";
import { ShareStoppedDialog } from "@/features/patient/components/share-stopped-dialog";
import { Tag } from "@/features/patient/components/tag";
import {
  acceptLine,
  accessLabels,
  facilityLabel,
  includedParts,
  sharePeriod,
  shareStatus,
  shareTag,
} from "@/features/patient/lib/sharing";
import { usePatient } from "@/features/patient/lib/use-patient";
import { formatDateCommaTime, formatDay } from "@/lib/format";

/** Where the details were opened from, for the way back. */
export type ShareDetailsFrom = "shares" | "access";

const backs: Record<ShareDetailsFrom, NonNullable<PageHeadingValue["back"]>> = {
  shares: { to: "/patient/sharing/shares", label: "Back to Your shares" },
  access: {
    to: "/patient/sharing/$tab",
    params: { tab: "history" },
    label: "Back to Access history",
  },
};

/**
 * One share: who and where, what they can (or could) see, who made it and when, whether they've
 * entered the access code yet, and, while it runs, Edit access and Stop sharing ("Share again"
 * once it ended or was stopped: those are read-only).
 */
export function ShareDetails({
  shareId,
  from = "shares",
}: {
  shareId: string;
  from?: ShareDetailsFrom;
}) {
  const { data: share, isPending } = useQuery(shareDetailsQuery(shareId));
  const { hin } = usePatient();
  // Whether it runs, as of when the page opened.
  const [now] = useState(() => new Date());
  const [editing, setEditing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [stopping, setStopping] = useState<Share | null>(null);
  const [stopped, setStopped] = useState<string | null>(null);

  const title = share ? `Shared with ${share.recipient.name}` : "Share";
  const heading = <PageHeading title={title} back={backs[from]} />;
  if (isPending) {
    return (
      <>
        {heading}
        <CardSkeleton />
      </>
    );
  }
  if (!share) {
    return (
      <>
        {heading}
        <PatientEmpty
          icon={<ShareNetworkIcon />}
          title="Share not found"
          description="It may have been removed. Your shares lists every share you’ve made."
        />
      </>
    );
  }

  const running = shareStatus(share, now) !== "ended";
  const tag = shareTag(share, now);
  const ended = share.stoppedAt ?? share.expiresAt;
  const waiting = acceptLine(share, now);
  const sharedBy = !share.sharedBy || share.sharedBy.hin === hin ? "You" : share.sharedBy.name;

  return (
    <div className="flex flex-col gap-6">
      {heading}
      <header className="flex items-center gap-3 rounded-xl border bg-card px-4 py-3">
        <PersonAvatar name={share.recipient.name} src={share.recipient.photoUrl} />
        <div className="flex min-w-0 flex-col">
          <p className="flex flex-wrap items-center gap-2">
            <span className="type-body-sm-medium text-fg-heading">{title}</span>
            <Tag tone={tag.tone}>{tag.label}</Tag>
          </p>
          <p className="type-caption text-fg-caption">
            {facilityLabel(share.facility)} · {sharePeriod(share, now)}
          </p>
        </div>
      </header>
      {waiting && (
        <p className="rounded-lg bg-warning-100 px-4 py-2.5 type-caption text-warning-700">
          {waiting}
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section aria-label="What they can see" className="flex flex-col gap-2">
          <SectionLabel>{running ? "What they can see" : "What they could see"}</SectionLabel>
          <DetailRows
            rows={[
              ["Access", accessLabels[share.access]],
              ["Includes", includedParts(share.items)],
              ["Reason", share.reason],
            ]}
          />
          <div className="pt-4">
            <ShareReportLink facility={share.facility.name} />
          </div>
        </section>

        <section aria-label="Details" className="flex flex-col gap-2">
          <SectionLabel>Details</SectionLabel>
          <DetailRows
            rows={[
              ["Shared by", sharedBy],
              ["Started", formatDateCommaTime(new Date(share.createdAt))],
              running
                ? ["Expires", formatDay(new Date(share.expiresAt))]
                : ["Ended", formatDay(new Date(ended))],
              [
                "Accepted",
                share.acceptedAt
                  ? formatDateCommaTime(new Date(share.acceptedAt))
                  : "Not yet accepted",
              ],
              [
                "Last viewed",
                share.lastViewedAt
                  ? formatDateCommaTime(new Date(share.lastViewedAt))
                  : "Not viewed yet",
              ],
            ]}
          />
          <div className="flex gap-3 pt-4 *:h-11 *:flex-1">
            {running ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  className="border-primary type-heading-sm text-primary"
                  onClick={() => setEditing(true)}
                >
                  Edit access
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="border-error-500 type-heading-sm text-error-500 hover:text-error-500"
                  onClick={() => setStopping(share)}
                >
                  Stop sharing
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="outline"
                className="border-primary type-heading-sm text-primary"
                onClick={() => setSharing(true)}
              >
                Share again
              </Button>
            )}
          </div>
        </section>
      </div>

      <ShareEditDialog share={share} open={editing} onOpenChange={setEditing} />
      <ShareDialog
        open={sharing}
        onOpenChange={setSharing}
        onStop={setStopping}
        prefill={{
          facility: share.facility.id ?? "",
          personId: share.recipient.id ?? "",
          items: share.items,
        }}
      />
      {stopping && (
        <ShareStopDialog
          share={stopping}
          onClose={() => setStopping(null)}
          onStopped={() => setStopped(stopping.recipient.name)}
        />
      )}
      {stopped && <ShareStoppedDialog name={stopped} onClose={() => setStopped(null)} />}
    </div>
  );
}
