import { ArrowClockwiseIcon, PaperPlaneTiltIcon, TagIcon } from "@phosphor-icons/react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { StatCard, StatGrid } from "@/components/dashboard/stat-card";
import { CalendarIcon, Clock01Icon, ClockIcon } from "@/components/hugeicons";
import { SuccessDialog } from "@/components/success-dialog";
import { TicketConversation } from "@/components/support/ticket-conversation";
import { TicketHeading } from "@/components/support/ticket-heading";
import { TicketInfo } from "@/components/support/ticket-info";
import { TicketProgress } from "@/components/support/ticket-progress";
import { TicketReplyBar } from "@/components/support/ticket-reply-bar";
import { Button } from "@/components/ui/button";
import {
  type SupportTicketDetail,
  ticketDetailQuery,
  ticketStatusLabels,
  useReopenTicket,
  useReplyToTicket,
  useResolveTicket,
} from "@/features/hospital-admin/api/pending-support";
import { SupportMessageDialog } from "@/features/hospital-admin/components/support-message-dialog";
import { SupportStatusTag } from "@/features/hospital-admin/components/support-status-tag";
import { getErrorMessage } from "@/lib/api";
import { ticketCategoryLabels, ticketTones, ticketUrgencyLabels } from "@/lib/facility-tickets";
import { formatDay, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const onError = (error: unknown) => toast.error(getErrorMessage(error));

const buttonBase = "h-12 gap-2 px-4 has-data-[icon=inline-start]:pl-4";

/**
 * One support ticket: what was reported, how far it's got, and the conversation with support.
 * An open one can be answered or marked as resolved; a resolved one can be reopened.
 */
export function SupportTicketDetails({ ticketId }: { ticketId: string }) {
  const { data: ticket } = useSuspenseQuery(ticketDetailQuery(ticketId));
  const [writing, setWriting] = useState<"reply" | "reopen" | null>(null);
  const [reopened, setReopened] = useState(false);
  const reply = useReplyToTicket(ticketId);
  const resolve = useResolveTicket(ticketId);
  const reopen = useReopenTicket(ticketId);
  const urgency = `${ticketUrgencyLabels[ticket.urgency]} urgency`;

  return (
    <div className="flex flex-col gap-6">
      <title>{`${ticket.title} · Help & Support · DocuHealth`}</title>
      <TicketHeading
        title={ticket.title}
        status={<SupportStatusTag status={ticket.status} />}
        details={[`#${ticket.id}`, ticketCategoryLabels[ticket.category], urgency]}
        actions={
          ticket.status === "resolved" ? (
            <Button
              className={cn(buttonBase, "type-heading-sm")}
              onClick={() => setWriting("reopen")}
            >
              <ArrowClockwiseIcon data-icon="inline-start" className="size-5" />
              Reopen ticket
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                className={cn(buttonBase, "bg-card type-body-sm-medium text-fg-heading")}
                loading={resolve.isPending}
                onClick={() =>
                  resolve.mutate(undefined, {
                    onSuccess: () => toast.success(`Ticket #${ticket.id} is marked as resolved.`),
                    onError,
                  })
                }
              >
                Mark as resolved
              </Button>
              <Button
                className={cn(buttonBase, "type-heading-sm")}
                onClick={() => setWriting("reply")}
              >
                <PaperPlaneTiltIcon data-icon="inline-start" className="size-5" />
                Reply to support
              </Button>
            </>
          )
        }
      />

      <SummaryCards ticket={ticket} urgency={urgency} />

      <div className="grid gap-6 xl:grid-cols-2">
        <TicketInfo
          ticket={ticket}
          description="What you reported to DocuHealth."
          urgencyLabel="Urgency"
          descriptionLabel="Your description"
        />
        <TicketProgress
          ticket={ticket}
          status={<SupportStatusTag status={ticket.status} />}
          wording={{
            waiting: "Support will look into it soon",
            reviewer: "DocuHealth Support",
            fixing: "Support is working on a fix",
            resolved: "Still an issue? Reopen this ticket",
          }}
        />
      </div>

      <TicketConversation ticket={ticket} side="facility" other="DocuHealth Support">
        {ticket.status === "resolved" ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-background p-3">
            <p className="type-body-sm-regular text-fg-caption">
              This ticket is resolved. Reopen it if the issue comes back.
            </p>
            <Button
              variant="outline"
              onClick={() => setWriting("reopen")}
              className="h-10 bg-card px-4 type-body-sm-medium text-fg-heading"
            >
              Reopen ticket
            </Button>
          </div>
        ) : (
          <TicketReplyBar to="DocuHealth Support" onSend={reply.mutateAsync} />
        )}
      </TicketConversation>

      {writing === "reply" && (
        <SupportMessageDialog
          icon={<PaperPlaneTiltIcon />}
          title="Reply to support"
          label="Your message"
          placeholder="Add more details or answer the support team’s question…"
          required="Write your message"
          confirmLabel="Send reply"
          pending={reply.isPending}
          onClose={() => setWriting(null)}
          onSend={(message) =>
            reply.mutate(
              { message, attachment: null },
              {
                onSuccess: () => {
                  setWriting(null);
                  toast.success("Reply sent to DocuHealth Support.");
                },
                onError,
              },
            )
          }
        />
      )}
      {writing === "reopen" && (
        <SupportMessageDialog
          icon={<ArrowClockwiseIcon />}
          title="Reopen ticket"
          label="What’s still happening?"
          placeholder="Tell support what’s still going wrong so they can pick it up again…"
          required="Say what’s still happening"
          confirmLabel="Reopen ticket"
          pending={reopen.isPending}
          onClose={() => setWriting(null)}
          onSend={(message) =>
            reopen.mutate(message, {
              onSuccess: () => {
                setWriting(null);
                setReopened(true);
              },
              onError,
            })
          }
        />
      )}
      <SuccessDialog
        open={reopened}
        onOpenChange={setReopened}
        title="Ticket reopened!"
        description={`We’ve moved #${ticket.id} back to In progress. Support will reply here${ticket.emailReplies ? " and by email" : ""}.`}
        primaryAction={{ label: "Done", onClick: () => setReopened(false) }}
      />
    </div>
  );
}

const statusText = {
  warning: "text-warning-700",
  info: "text-info-500",
  success: "text-success-500",
} as const;

/** The four headline facts: status, category, when it was sent and when it last changed. */
function SummaryCards({ ticket, urgency }: { ticket: SupportTicketDetail; urgency: string }) {
  const submitted = new Date(ticket.submittedAt);
  const updated = new Date(ticket.updatedAt);
  const statusNote = {
    submitted: "Waiting for support to pick it up",
    in_progress: "Support is working on a fix",
    resolved: ticket.fixedAt
      ? "Fixed by DocuHealth Support"
      : `Marked as resolved by ${ticket.resolvedBy}`,
  }[ticket.status];

  return (
    // One per row on phones: the values here are dates and names, too long to sit two across.
    <StatGrid aria-label="Summary" className="grid-cols-1 sm:grid-cols-2">
      <StatCard
        icon={<Clock01Icon />}
        label="Ticket status"
        value={
          <span className={cn("flex items-center gap-2", statusText[ticketTones[ticket.status]])}>
            <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-current" />
            {ticketStatusLabels[ticket.status]}
          </span>
        }
        note={statusNote}
      />
      <StatCard
        icon={<TagIcon />}
        label="Category"
        value={ticketCategoryLabels[ticket.category]}
        note={urgency}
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
        note={`${formatTime(updated)} · ${ticket.updatedBy}`}
      />
    </StatGrid>
  );
}
