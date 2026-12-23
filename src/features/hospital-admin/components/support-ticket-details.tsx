import {
  ArrowClockwiseIcon,
  FileTextIcon,
  PaperPlaneTiltIcon,
  TagIcon,
} from "@phosphor-icons/react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { OrderCard } from "@/components/dashboard/order-card";
import { ProgressSteps } from "@/components/dashboard/progress-steps";
import { StatCard, StatGrid } from "@/components/dashboard/stat-card";
import { CalendarIcon, Clock01Icon, ClockIcon } from "@/components/hugeicons";
import { SuccessDialog } from "@/components/success-dialog";
import { Button } from "@/components/ui/button";
import {
  type SupportTicketDetail,
  ticketCategoryLabels,
  ticketDetailQuery,
  ticketStatusLabels,
  ticketUrgencyLabels,
  useReopenTicket,
  useReplyToTicket,
  useResolveTicket,
} from "@/features/hospital-admin/api/pending-support";
import { SupportConversation } from "@/features/hospital-admin/components/support-conversation";
import { SupportMessageDialog } from "@/features/hospital-admin/components/support-message-dialog";
import { SupportStatusTag } from "@/features/hospital-admin/components/support-status-tag";
import { SupportTicketInfo } from "@/features/hospital-admin/components/support-ticket-info";
import { ticketSteps, ticketTones } from "@/features/hospital-admin/lib/support";
import { getErrorMessage } from "@/lib/api";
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3 sm:items-center">
          <span className="grid size-12 shrink-0 place-content-center rounded-full border bg-card text-fg-body">
            <FileTextIcon className="size-5" />
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h1 className="type-h4">{ticket.title}</h1>
              <SupportStatusTag status={ticket.status} />
            </div>
            {/* Ruled between details; the clipping hides the rule that would start each line. */}
            <div className="overflow-hidden">
              <p className="-ml-3.25 flex flex-wrap gap-y-1 type-body-sm-regular text-fg-caption">
                {[`#${ticket.id}`, ticketCategoryLabels[ticket.category], urgency].map((detail) => (
                  <span key={detail} className="border-l border-divider px-3">
                    {detail}
                  </span>
                ))}
              </p>
            </div>
          </div>
        </div>
        <div className="flex w-full flex-wrap gap-4 *:flex-1 sm:w-auto sm:*:flex-none">
          {ticket.status === "resolved" ? (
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
          )}
        </div>
      </div>

      <SummaryCards ticket={ticket} urgency={urgency} />

      <div className="grid gap-6 xl:grid-cols-2">
        <SupportTicketInfo ticket={ticket} />
        <OrderCard
          title="Progress"
          description="Where this ticket is now."
          action={<SupportStatusTag status={ticket.status} />}
        >
          <div className="pt-2">
            <ProgressSteps steps={ticketSteps(ticket)} tone="warning" />
          </div>
        </OrderCard>
      </div>

      <SupportConversation ticket={ticket} onReopen={() => setWriting("reopen")} />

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
