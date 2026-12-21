import { CaretLeftIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { CountTab, CountTabsList } from "@/components/dashboard/count-tabs";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import {
  type ReceivedShare,
  type ShareKind,
  shareKindLabels,
} from "@/features/shared-records/api/shared-records";
import { SharedKindPanel } from "@/features/shared-records/components/shared-kind-panel";
import { patientLine, untilLine } from "@/features/shared-records/lib/shared-records";

/**
 * A patient's shared record: who it is, why and until when, then a tab per kind they shared. A
 * tab's records are read only once it's opened (and only once), as each read is logged for the
 * patient to see.
 */
export function SharedRecordView({ share, onBack }: { share: ReceivedShare; onBack: () => void }) {
  const [kind, setKind] = useState<ShareKind | undefined>(share.kinds[0]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Button variant="ghost" onClick={onBack} className="self-start rounded-md px-2">
          <CaretLeftIcon data-icon="inline-start" />
          Shared with me
        </Button>
        <div className="flex flex-col gap-0.5">
          <h1 className="type-h4">{share.patient.name}</h1>
          <p className="type-body-sm-regular text-fg-caption">{patientLine(share)}</p>
          <p className="type-body-sm-regular text-fg-caption">
            {[share.reason, untilLine(share), "View only"].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>

      <section aria-label="Shared record" className="@container rounded-xl border bg-card p-4">
        {kind ? (
          <Tabs value={kind} onValueChange={(next) => setKind(next as ShareKind)} className="gap-4">
            <CountTabsList className="-mx-4 -mt-4 w-auto px-4">
              {share.kinds.map((each) => (
                <CountTab key={each} value={each}>
                  {shareKindLabels[each]}
                </CountTab>
              ))}
            </CountTabsList>
            {/* Only the open tab is mounted, so only it is read. */}
            <TabsContent value={kind}>
              <SharedKindPanel shareId={share.id} kind={kind} />
            </TabsContent>
          </Tabs>
        ) : (
          <p className="type-body-sm-regular text-fg-caption">
            This share holds nothing this app can show yet.
          </p>
        )}
      </section>
    </div>
  );
}
