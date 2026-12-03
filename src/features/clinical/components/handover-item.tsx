import { StatusPill } from "@/components/dashboard/status-pill";
import { AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import type { Handover } from "@/features/clinical/api/handovers";
import { formatDayAndTime } from "@/lib/format";

/**
 * One handover in an accordion: the patient, who it went to or came from, and when; it opens to
 * what was handed over. `marked` adds a Sent / Received pill (a doctor's list mixes both).
 */
export function HandoverItem({
  handover,
  sent,
  marked,
  now,
}: {
  handover: Handover;
  sent: boolean;
  marked: boolean;
  now: Date;
}) {
  const when = handover.at && formatDayAndTime(new Date(handover.at), now);
  const colleague = sent
    ? handover.to && `To ${handover.to}`
    : handover.from && `From ${handover.from}`;
  return (
    <AccordionItem value={handover.id}>
      <AccordionTrigger className="gap-3 py-3 hover:no-underline">
        <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left">
          <span className="flex flex-wrap items-center gap-2">
            <span className="type-body-sm-medium text-fg-heading">{handover.patientName}</span>
            {marked && (
              <StatusPill tone={sent ? "neutral" : "info"}>{sent ? "Sent" : "Received"}</StatusPill>
            )}
          </span>
          <span className="type-caption text-fg-caption">
            {[`HIN ${handover.hin}`, colleague, when && `${when.day}, ${when.time}`]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </span>
      </AccordionTrigger>
      <AccordionContent>
        <dl className="flex flex-col divide-y rounded-lg border">
          {handover.sections.map(({ label, text }) => (
            <div key={label} className="grid gap-1 px-4 py-2.5 sm:grid-cols-[14rem_1fr] sm:gap-3">
              <dt className="type-body-sm-regular text-fg-caption">{label}</dt>
              <dd className="type-body-sm-regular break-words whitespace-pre-line text-fg-heading">
                {text}
              </dd>
            </div>
          ))}
        </dl>
      </AccordionContent>
    </AccordionItem>
  );
}
