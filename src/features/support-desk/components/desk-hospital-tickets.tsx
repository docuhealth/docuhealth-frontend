import { useSuspenseQuery } from "@tanstack/react-query";
import { MailIcon } from "@/components/hugeicons";
import { Button } from "@/components/ui/button";
import { deskHospitalQuery, hospitalPlanLabels } from "@/features/support-desk/api/pending-desk";
import { DeskTicketCard } from "@/features/support-desk/components/desk-ticket-card";

/** One hospital: who to talk to there, and its tickets. */
export function DeskHospitalTickets({ hospitalId }: { hospitalId: string }) {
  const { data: hospital } = useSuspenseQuery(deskHospitalQuery(hospitalId));
  return (
    <div className="flex flex-col gap-6">
      <title>{`${hospital.name} · Support desk · DocuHealth`}</title>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="type-h4">{hospital.name}</h1>
          <p className="type-body-sm-regular wrap-anywhere text-fg-caption">
            {[
              hospital.city,
              hospital.contact,
              hospital.email,
              `${hospitalPlanLabels[hospital.plan]} plan`,
            ].join(" · ")}
          </p>
        </div>
        <Button
          asChild
          variant="outline"
          className="h-12 w-full gap-2 bg-card px-4 type-body-sm-medium text-fg-heading sm:w-auto"
        >
          <a href={`mailto:${hospital.email}`}>
            <MailIcon data-icon="inline-start" className="size-5" />
            Email hospital
          </a>
        </Button>
      </div>
      {/* Another hospital, picked from the filter, starts on its own list. */}
      <DeskTicketCard key={hospital.id} name={`hospital.${hospital.id}`} hospital={hospital} />
    </div>
  );
}
