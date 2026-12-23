import { CheckCircleIcon } from "@phosphor-icons/react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { StatCard, StatGrid } from "@/components/dashboard/stat-card";
import { CalendarIcon, Clock01Icon, ClockIcon, HospitalIcon } from "@/components/hugeicons";
import { TicketConversation } from "@/components/support/ticket-conversation";
import { TicketHeading } from "@/components/support/ticket-heading";
import { TicketInfo } from "@/components/support/ticket-info";
import { TicketProgress } from "@/components/support/ticket-progress";
import { TicketReplyBar } from "@/components/support/ticket-reply-bar";
import { Button } from "@/components/ui/button";
import {
  type DeskTicketDetail,
  deskTicketQuery,
  hospitalPlanLabels,
  useAnswerTicket,
} from "@/features/support-desk/api/pending-desk";
import { DeskStatusTag } from "@/features/support-desk/components/desk-status-tag";
import { TicketStatusDialog } from "@/features/support-desk/components/ticket-status-dialog";
import { deskStatusLabels } from "@/features/support-desk/lib/desk";
import { ticketTones, ticketUrgencyLabels } from "@/lib/facility-tickets";
import { formatDay, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

/** "Assigned to you", or who picked it up; null for a new one. */
const assignedTo = ({ assignee }: DeskTicketDetail) =>
  assignee && `Assigned to ${assignee.mine ? "you" : assignee.name}`;

/**
 * One hospital's ticket: what it reported, how far it's got, and the conversation. Answering a
 * new one picks it up; it can be moved on, resolved, and moved back.
 */
export function DeskTicketDetails({ ticketId }: { ticketId: string }) {
  const { data: ticket } = useSuspenseQuery(deskTicketQuery(ticketId));
  const [changing, setChanging] = useState<"status" | "resolve" | null>(null);
  const answer = useAnswerTicket(ticketId);
  const { name } = ticket.hospital;

  return (
    <div className="flex flex-col gap-6">
      <title>{`${ticket.title} · Support desk · DocuHealth`}</title>
      <TicketHeading
        title={ticket.title}
        status={<DeskStatusTag status={ticket.status} />}
        details={[`#${ticket.id}`, name, `${ticketUrgencyLabels[ticket.urgency]} priority`]}
        actions={
          <>
            <Button
              variant="outline"
              className="h-12 bg-card px-4 type-body-sm-medium text-fg-heading"
              onClick={() => setChanging("status")}
            >
              Change status
            </Button>
            {ticket.status !== "resolved" && (
              <Button
                className="h-12 gap-2 px-4 type-heading-sm has-data-[icon=inline-start]:pl-4"
                onClick={() => setChanging("resolve")}
              >
                <CheckCircleIcon data-icon="inline-start" className="size-5" />
                Mark as resolved
              </Button>
            )}
          </>
        }
      />

      <SummaryCards ticket={ticket} />

      <div className="grid gap-6 xl:grid-cols-2">
        <TicketInfo
          ticket={ticket}
          description={`What ${name} reported.`}
          urgencyLabel="Priority"
          descriptionLabel="Description"
        />
        <TicketProgress
          ticket={ticket}
          status={<DeskStatusTag status={ticket.status} />}
          wording={{
            waiting: "Reply, or change the status, to pick it up",
            reviewer: assignedTo(ticket) ?? "DocuHealth Support",
            fixing: "Say what you found with Change status",
            resolved: `By ${ticket.resolvedBy}`,
          }}
        />
      </div>

      <TicketConversation ticket={ticket} side="support" other={name}>
        {ticket.status === "resolved" ? (
          <p className="rounded-lg border bg-background p-3 type-body-sm-regular text-fg-caption">
            This ticket is resolved. Change its status to write to {name} again.
          </p>
        ) : (
          <TicketReplyBar to={name} onSend={answer.mutateAsync} />
        )}
      </TicketConversation>

      {changing && (
        <TicketStatusDialog
          ticket={ticket}
          resolving={changing === "resolve"}
          onClose={() => setChanging(null)}
        />
      )}
    </div>
  );
}

const statusText = {
  warning: "text-warning-700",
  info: "text-info-500",
  success: "text-success-500",
} as const;

/** The four headline facts: status, whose it is, when it was sent and when it last changed. */
function SummaryCards({ ticket }: { ticket: DeskTicketDetail }) {
  const submitted = new Date(ticket.submittedAt);
  const updated = new Date(ticket.updatedAt);
  return (
    // One per row on phones: the values here are dates and names, too long to sit two across.
    <StatGrid aria-label="Summary" className="grid-cols-1 sm:grid-cols-2">
      <StatCard
        icon={<Clock01Icon />}
        label="Ticket status"
        value={
          <span className={cn("flex items-center gap-2", statusText[ticketTones[ticket.status]])}>
            <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-current" />
            {deskStatusLabels[ticket.status]}
          </span>
        }
        note={
          ticket.status === "resolved"
            ? `By ${ticket.resolvedBy}`
            : (assignedTo(ticket) ?? "Waiting to be picked up")
        }
      />
      <StatCard
        icon={<HospitalIcon />}
        label="Hospital"
        value={<span title={ticket.hospital.name}>{ticket.hospital.name}</span>}
        note={`${ticket.hospital.city} · ${hospitalPlanLabels[ticket.hospital.plan]} plan`}
      />
      <StatCard
        icon={<CalendarIcon />}
        label="Submitted on"
        value={formatDay(submitted)}
        note={`${formatTime(submitted)} · ${ticket.submittedBy}`}
      />
      <StatCard
        icon={<ClockIcon />}
        label="Last update"
        value={formatDay(updated)}
        note={`${formatTime(updated)} · ${ticket.hospitalReplied ? `${ticket.updatedBy} replied` : ticket.updatedBy}`}
      />
    </StatGrid>
  );
}
