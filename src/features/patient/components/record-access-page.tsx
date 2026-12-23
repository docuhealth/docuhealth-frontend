import { ShieldCheckIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PersonAvatar } from "@/components/dashboard/person-avatar";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { type AccessActivity, recordAccessQuery } from "@/features/patient/api/pending-life-stage";
import { FamilyDetailsDialog } from "@/features/patient/components/family-details-dialog";
import { OwnProfileCard } from "@/features/patient/components/own-profile-card";
import { PageHeading } from "@/features/patient/components/page-heading";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { RecordList, SectionLabel } from "@/features/patient/components/patient-ui";
import { RelatedRow } from "@/features/patient/components/related-row";
import { useLifeStage } from "@/features/patient/lib/use-life-stage";
import { formatDateCommaTime } from "@/lib/format";

/**
 * Who can see a teen's record: their guardian (all but the private parts) and their care team,
 * and what was done with it lately. TODO(api): see `pending-life-stage.ts`.
 */
export function RecordAccessPage() {
  const guardian = useLifeStage()?.guardian;
  const { data, isError } = useQuery(recordAccessQuery());
  const access = data ?? (isError ? { careTeam: [], activity: [] } : undefined);
  const [open, setOpen] = useState<AccessActivity | null>(null);
  const seesRecord = guardian && !guardian.accessEndedAt;

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Record access" subtitle="Who has access to see my record" />
      <OwnProfileCard you />
      {!access ? (
        <ListSkeleton />
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[4fr_3fr]">
          <section aria-label="People with access" className="flex flex-col gap-2">
            <SectionLabel>People with access</SectionLabel>
            {seesRecord || access.careTeam.length ? (
              <RecordList label="People with access">
                {seesRecord && (
                  <li className="flex items-center gap-3 px-4 py-3">
                    <PersonAvatar name={guardian.name} src={guardian.photoUrl} />
                    <AccessLines
                      title={guardian.name}
                      detail="Guardian · Sees your record except private health"
                    />
                  </li>
                )}
                {access.careTeam.length > 0 && (
                  <li className="flex items-center gap-3 px-4 py-3">
                    <span className="grid size-8 shrink-0 place-content-center rounded-full bg-success-100 text-success-700">
                      <ShieldCheckIcon className="size-4" aria-hidden />
                    </span>
                    <AccessLines
                      title="Your care team"
                      detail={`${access.careTeam.join(", ")} · Full access, including private health`}
                    />
                  </li>
                )}
              </RecordList>
            ) : (
              <PatientEmpty
                icon={<ShieldCheckIcon />}
                title="No one yet"
                description="Anyone who can see your record will show here."
              />
            )}
          </section>
          <section aria-label="Recent activity" className="flex flex-col gap-2">
            <SectionLabel>Recent activity</SectionLabel>
            {access.activity.length ? (
              <RecordList label="Recent activity">
                {access.activity.map((event) => (
                  <RelatedRow
                    key={event.id}
                    title={event.title}
                    detail={formatDateCommaTime(new Date(event.at))}
                    onClick={() => setOpen(event)}
                  />
                ))}
              </RecordList>
            ) : (
              <p className="rounded-xl border bg-card px-4 py-6 text-center type-body-sm-regular text-fg-caption">
                Nothing yet
              </p>
            )}
          </section>
        </div>
      )}
      {open && (
        <FamilyDetailsDialog
          title={open.title}
          description="What happened with your record."
          rows={[
            ["When", formatDateCommaTime(new Date(open.at))],
            ["Details", open.detail],
          ]}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}

function AccessLines({ title, detail }: { title: string; detail: string }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="truncate type-body-sm-medium text-fg-heading">{title}</span>
      <span className="type-caption text-fg-caption">{detail}</span>
    </span>
  );
}
