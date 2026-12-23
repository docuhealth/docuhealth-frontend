import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

/** A ticket or hospital that couldn't be opened, with the way back to its list. */
export function DeskNotFound({ what }: { what: "ticket" | "hospital" }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border bg-card px-6 py-16 text-center">
      <title>{`${what === "ticket" ? "Ticket" : "Hospital"} not found · Support desk · DocuHealth`}</title>
      <h1 className="type-h4">We couldn’t find this {what}</h1>
      <p className="type-body-sm-regular text-fg-caption">The link may be wrong or out of date.</p>
      <Button asChild variant="outline" className="h-11 px-5">
        {what === "ticket" ? (
          <Link to="/admin/support/tickets">Back to Tickets</Link>
        ) : (
          <Link to="/admin/support/hospitals">Back to Hospitals</Link>
        )}
      </Button>
    </div>
  );
}
