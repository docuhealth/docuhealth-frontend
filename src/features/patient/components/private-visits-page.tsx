import {
  CalendarCheckIcon,
  type Icon,
  LockSimpleIcon,
  NotePencilIcon,
  StethoscopeIcon,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { type PrivateVisit, privateVisitsQuery } from "@/features/patient/api/pending-life-stage";
import { FamilyDetailsDialog } from "@/features/patient/components/family-details-dialog";
import { OwnProfileCard } from "@/features/patient/components/own-profile-card";
import { PageHeading } from "@/features/patient/components/page-heading";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { RecordList, SectionLabel } from "@/features/patient/components/patient-ui";
import { RelatedRow } from "@/features/patient/components/related-row";
import { formatDateCommaTime, formatDay } from "@/lib/format";

const kinds: Record<
  PrivateVisit["kind"],
  { icon: Icon; tone: "warning" | "neutral"; line: (visit: PrivateVisit) => string }
> = {
  consultation: {
    icon: StethoscopeIcon,
    tone: "warning",
    line: ({ at, doctor }) => [formatDay(new Date(at)), doctor].filter(Boolean).join(" · "),
  },
  notes: {
    icon: NotePencilIcon,
    tone: "neutral",
    line: ({ at }) => `Added ${formatDay(new Date(at))}`,
  },
  follow_up: {
    icon: CalendarCheckIcon,
    tone: "neutral",
    line: ({ at }) => formatDateCommaTime(new Date(at)),
  },
};

/**
 * A teen's private visits: the consultations, notes and follow-ups their guardian can't see.
 * TODO(api): see `pending-life-stage.ts`; empty off the mock dev server.
 */
export function PrivateVisitsPage() {
  const { data, isError } = useQuery(privateVisitsQuery());
  const visits = data ?? (isError ? [] : undefined);
  const [open, setOpen] = useState<PrivateVisit | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Your private visits" subtitle="Consultations, notes and follow-ups" />
      <OwnProfileCard opensSettings />
      <section aria-label="Your private visits" className="flex flex-col gap-2">
        <SectionLabel>Your private visits</SectionLabel>
        {!visits ? (
          <ListSkeleton />
        ) : visits.length ? (
          <RecordList label="Private visits">
            {visits.map((visit) => {
              const { icon: KindIcon, tone, line } = kinds[visit.kind];
              return (
                <RelatedRow
                  key={visit.id}
                  icon={<KindIcon aria-hidden />}
                  tone={tone}
                  title={visit.title}
                  detail={line(visit)}
                  onClick={() => setOpen(visit)}
                />
              );
            })}
          </RecordList>
        ) : (
          <PatientEmpty
            icon={<LockSimpleIcon />}
            title="No private visits yet"
            description="Visits you and your doctor keep private will show here. Only you and your care team can see them."
          />
        )}
      </section>
      {open && (
        <FamilyDetailsDialog
          title={open.title}
          description="Only you and your care team can see this."
          rows={[
            ["Date", formatDateCommaTime(new Date(open.at))],
            ["Doctor", open.doctor],
            ["Hospital", open.facility],
            ["Notes", open.notes],
          ]}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}
