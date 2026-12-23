import {
  FlagIcon,
  HeadsetIcon,
  PhoneIcon,
  QuestionIcon,
  ReceiptIcon,
  ShieldWarningIcon,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { SearchField } from "@/components/dashboard/search-field";
import { ticketOptionsQuery } from "@/features/patient/api/support-tickets";
import { FaqList } from "@/features/patient/components/faq-list";
import { GetInTouchDialog } from "@/features/patient/components/get-in-touch-dialog";
import { HelpReportsList } from "@/features/patient/components/help-reports-list";
import { PageHeading } from "@/features/patient/components/page-heading";
import { RecordList, SectionLabel } from "@/features/patient/components/patient-ui";
import { RelatedRow } from "@/features/patient/components/related-row";
import { SupportReportDialog } from "@/features/patient/components/support-report-dialog";
import { helpArticles, searchArticles } from "@/features/patient/lib/help-articles";
import { canReport } from "@/features/patient/lib/tickets";
import { useReports } from "@/features/patient/lib/use-reports";
import type { TicketKind } from "@/lib/support-tickets";

/**
 * Help & support: search the FAQs, get in touch, report a problem with the app or the record,
 * and the reports sent so far. TODO(api): messages to support are pending (`pending-support.ts`).
 */
export function HelpPage() {
  const { reports, isError } = useReports();
  const { data: options } = useQuery(ticketOptionsQuery());
  const [query, setQuery] = useState("");
  const [inTouch, setInTouch] = useState(false);
  const [reporting, setReporting] = useState<"message" | TicketKind | null>(null);
  const matches = searchArticles(helpArticles, query);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <PageHeading title="Help & support" subtitle="We usually reply in about 4 hours" />
      <div className="flex flex-col gap-6">
        <SearchField
          size="lg"
          label="Search help articles"
          placeholder="Search help articles"
          value={query}
          onChange={setQuery}
        />
        {query.trim() ? (
          <section aria-label="Matching articles" className="flex flex-col gap-3">
            <SectionLabel>Help articles</SectionLabel>
            {matches.length > 0 ? (
              <FaqList articles={matches} />
            ) : (
              <p className="type-body-sm-regular text-fg-caption">
                No articles match “{query.trim()}”. Try other words, or contact support.
              </p>
            )}
          </section>
        ) : (
          <>
            <section className="flex flex-col gap-2">
              <SectionLabel>App &amp; account help</SectionLabel>
              <RecordList label="App & account help">
                <RelatedRow
                  icon={<QuestionIcon />}
                  title="FAQs & help articles"
                  detail="Answers to common questions"
                  to="/patient/help/faqs"
                />
                <RelatedRow
                  icon={<HeadsetIcon />}
                  title="Contact support"
                  detail="Replies in about 4 hours"
                  onClick={() => setInTouch(true)}
                />
                <RelatedRow
                  icon={<FlagIcon />}
                  title="Report a problem"
                  detail="Something not working in the app?"
                  to="/patient/help/report"
                />
              </RecordList>
            </section>
            <section className="flex flex-col gap-2">
              <SectionLabel>Your record</SectionLabel>
              <RecordList label="Your record">
                {canReport(options, "incorrect_information") && (
                  <RelatedRow
                    icon={<FlagIcon />}
                    title="Report incorrect health information"
                    detail="Something wrong in your record?"
                    onClick={() => setReporting("incorrect_information")}
                  />
                )}
                {canReport(options, "unknown_access") && (
                  <RelatedRow
                    icon={<ShieldWarningIcon />}
                    tone="error"
                    title="Report unauthorised access"
                    detail="Someone saw your record who shouldn’t have?"
                    onClick={() => setReporting("unknown_access")}
                  />
                )}
                {canReport(options, "payment_not_showing") && (
                  <RelatedRow
                    icon={<ReceiptIcon />}
                    title="Report a missing payment"
                    detail="You paid, but it still shows as owed?"
                    onClick={() => setReporting("payment_not_showing")}
                  />
                )}
              </RecordList>
            </section>
          </>
        )}
        <p
          role="note"
          className="flex items-center gap-2 rounded-md border border-error-500/30 bg-error-100 px-4 py-3 type-caption text-error-700"
        >
          <PhoneIcon aria-hidden className="size-4 shrink-0" />
          In an emergency, call 112 or go to the nearest hospital.
        </p>
      </div>

      <section className="flex flex-col gap-2">
        <SectionLabel>Your reports</SectionLabel>
        <HelpReportsList label="Your reports" reports={reports} isError={isError} />
      </section>

      <GetInTouchDialog
        open={inTouch}
        onOpenChange={setInTouch}
        onMessage={() => {
          setInTouch(false);
          setReporting("message");
        }}
      />
      <SupportReportDialog
        kind={reporting ?? "message"}
        open={reporting !== null}
        onOpenChange={(open) => !open && setReporting(null)}
      />
    </div>
  );
}
