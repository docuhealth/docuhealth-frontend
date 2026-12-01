import { IdentificationCardIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { bannerLine, type ViewedPerson } from "@/features/patient/lib/profiles";
import { cn } from "@/lib/utils";

/**
 * Across the top of every page while the patient views someone else: whose record it is (brand
 * for a dependant, purple for someone they're a proxy for) and the way back to their own.
 */
export function ProfileBanner({
  person,
  onSwitchBack,
  onSwitchAccounts,
}: {
  person: ViewedPerson;
  onSwitchBack: () => void;
  onSwitchAccounts: () => void;
}) {
  const [now] = useState(() => new Date());
  const dependant = person.kind === "dependant";
  return (
    <section
      aria-label="Whose record"
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 text-white sm:px-5",
        dependant ? "bg-primary" : "bg-purple-500",
      )}
    >
      <IdentificationCardIcon className="size-5 shrink-0" aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="type-body-sm-medium">
          {dependant ? `You’re viewing ${person.name}’s record` : `You’re helping ${person.name}`}
        </p>
        <p className="type-caption text-white/80">{bannerLine(person, now)}</p>
      </div>
      <Button
        type="button"
        variant="outline"
        className="h-9 border-none bg-card px-4 type-body-sm-medium text-primary hover:bg-card/90"
        onClick={dependant ? onSwitchBack : onSwitchAccounts}
      >
        {dependant ? "Switch back to you" : "Switch Accounts"}
      </Button>
    </section>
  );
}
