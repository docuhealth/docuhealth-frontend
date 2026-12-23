import type { ReactNode } from "react";
import { OrderCard } from "@/components/dashboard/order-card";
import { type ProgressStep, ProgressSteps } from "@/components/dashboard/progress-steps";
import type { TicketDetails } from "@/lib/facility-tickets";
import { formatDateCommaTime } from "@/lib/format";

/** How the steps are worded for whoever's reading: the hospital, or DocuHealth's support desk. */
type Wording = {
  /** Before anyone has picked it up. */
  waiting: string;
  /** Who's looking into it, e.g. "DocuHealth Support" or "Assigned to you". */
  reviewer: string;
  /** While it's being fixed, when support hasn't said what it found. */
  fixing: string;
  /** After the day it was resolved. */
  resolved: string;
};

const at = (time: string) => formatDateCommaTime(new Date(time));

/**
 * A ticket's steps so far and still to come. One closed early (the hospital marked it resolved
 * before support got to it) leaves out the steps that never happened.
 */
function stepsOf(ticket: TicketDetails, wording: Wording): ProgressStep[] {
  const resolved = ticket.status === "resolved";
  const submitted: ProgressStep = {
    title: "Ticket submitted",
    detail: `${at(ticket.submittedAt)} · ${ticket.submittedBy}`,
    state: "done",
  };
  const review: ProgressStep | false = ticket.reviewedAt
    ? {
        title: "Under review",
        detail: `${at(ticket.reviewedAt)} · ${wording.reviewer}`,
        state: "done",
      }
    : !resolved && { title: "Under review", detail: wording.waiting, state: "current" };
  const fix: ProgressStep | false = ticket.fixedAt
    ? {
        title: "Fix rolled out",
        detail: [at(ticket.fixedAt), ticket.fixNote].filter(Boolean).join(" · "),
        state: "done",
      }
    : !resolved && {
        title: "Fix in progress",
        detail: ticket.reviewedAt
          ? (ticket.fixNote ?? wording.fixing)
          : "After support has looked into it",
        state: ticket.reviewedAt ? "current" : "upcoming",
      };
  const end: ProgressStep = ticket.resolvedAt
    ? {
        title: "Resolved",
        detail: `${at(ticket.resolvedAt)} · ${wording.resolved}`,
        state: "done",
      }
    : { title: "Resolved", detail: "Not resolved yet", state: "upcoming" };

  return [submitted, review, fix, end].filter((step) => step !== false);
}

/** The card showing how far a ticket has got; `status` is its tag. */
export function TicketProgress({
  ticket,
  wording,
  status,
}: {
  ticket: TicketDetails;
  wording: Wording;
  status: ReactNode;
}) {
  return (
    <OrderCard title="Progress" description="Where this ticket is now." action={status}>
      <div className="pt-2">
        <ProgressSteps steps={stepsOf(ticket, wording)} tone="warning" />
      </div>
    </OrderCard>
  );
}
