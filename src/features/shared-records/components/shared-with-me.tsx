import { KeyIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { DashboardTable, PersonCell } from "@/components/dashboard/dashboard-table";
import { ListSkeleton, RoutePending } from "@/components/dashboard/skeletons";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import { receivedSharesQuery, shareKindLabels } from "@/features/shared-records/api/shared-records";
import { AccessCodeDialog } from "@/features/shared-records/components/access-code-dialog";
import { SharedRecordView } from "@/features/shared-records/components/shared-record-view";
import { patientLine, untilLine } from "@/features/shared-records/lib/shared-records";

/**
 * "Shared with me": the patients who shared their record with this staff member and entered
 * their code, and an "Enter access code" button for a new one. `shareId` (in the address) opens
 * one share's record; a share that ended drops off the list.
 */
export function SharedWithMe({
  shareId,
  onOpen,
}: {
  shareId: string | undefined;
  onOpen: (shareId: string | undefined) => void;
}) {
  const { data: shares, isError } = useQuery(receivedSharesQuery());
  const [entering, setEntering] = useState(false);

  const open = shareId ? shares?.find((share) => share.id === shareId) : undefined;
  if (shareId && !shares && !isError) return <RoutePending />;
  if (open) return <SharedRecordView share={open} onBack={() => onOpen(undefined)} />;

  const empty = isError
    ? "We couldn’t load the records shared with you. Try again in a moment."
    : shares?.length === 0 &&
      "No one has shared their record with you yet. When a patient gives you an access code, enter it here.";
  const kindsOf = (kinds: (keyof typeof shareKindLabels)[]) =>
    kinds.map((kind) => shareKindLabels[kind]).join(", ");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="type-h4">Shared with me</h1>
          <p className="type-body-sm-regular text-fg-caption">
            Records patients have shared with you, for as long as they allow.
          </p>
        </div>
        <Button onClick={() => setEntering(true)} className="h-11 rounded-md px-5 type-heading-sm">
          <KeyIcon data-icon="inline-start" />
          Enter access code
        </Button>
      </div>

      {shareId && shares && !open && (
        <p role="alert" className="rounded-lg bg-warning-100 p-3 type-body-sm-regular text-fg-body">
          That share has ended or was stopped, so its record can’t be opened.
        </p>
      )}

      <section aria-label="Shared records" className="@container rounded-xl border bg-card p-4">
        <div className="hidden @3xl:block">
          <DashboardTable
            compact
            className="mt-0 type-body-sm-regular [&_tbody_tr:last-child]:border-b"
            columns={[
              { label: "Patient", className: "type-body-sm-regular" },
              { label: "Shared", className: "w-[30%] type-body-sm-regular" },
              { label: "Access", className: "w-[18%] type-body-sm-regular" },
              { label: "Actions", hideLabel: true, className: "w-28" },
            ]}
            loading={!shares && !isError}
            empty={empty}
          >
            {(shares ?? []).map((share) => (
              <TableRow key={share.id}>
                <TableCell>
                  <PersonCell
                    name={share.patient.name}
                    avatarUrl={null}
                    detail={patientLine(share)}
                  />
                </TableCell>
                <TableCell className="text-pretty">{kindsOf(share.kinds)}</TableCell>
                <TableCell>{untilLine(share)}</TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-md"
                    onClick={() => onOpen(share.id)}
                    aria-label={`Open ${share.patient.name}’s record`}
                  >
                    Open
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </DashboardTable>
        </div>

        <div className="@3xl:hidden">
          {empty ? (
            <EmptyState compact description={empty} />
          ) : !shares ? (
            <ListSkeleton className="py-4" />
          ) : (
            <ul aria-label="Shared records">
              {shares.map((share) => (
                <li key={share.id} className="border-b last:border-b-0">
                  <button
                    type="button"
                    onClick={() => onOpen(share.id)}
                    className="flex w-full flex-col gap-1 px-1 py-3 text-left type-caption"
                  >
                    <PersonCell
                      name={share.patient.name}
                      avatarUrl={null}
                      detail={patientLine(share)}
                    />
                    <span className="pl-10 text-fg-caption">
                      {kindsOf(share.kinds)} · {untilLine(share)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <AccessCodeDialog
        open={entering}
        onOpenChange={setEntering}
        onAccepted={(share) => {
          setEntering(false);
          onOpen(share.id);
        }}
      />
    </div>
  );
}
