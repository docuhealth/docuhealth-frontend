import { CopyIcon } from "@phosphor-icons/react";
import { SectionLabel } from "@/features/patient/components/patient-ui";
import { ShareCopyButton } from "@/features/patient/components/share-copy-button";
import { usePatient } from "@/features/patient/lib/use-patient";

/** "Your health ID (HIN)": the patient's HIN to give a facility, with a copy button. */
export function FacilityHinCard() {
  const { hin } = usePatient();
  return (
    <section
      aria-label="Your health ID (HIN)"
      className="mt-3 flex w-full max-w-md flex-col gap-2 rounded-xl border border-info-100 bg-info-100/40 p-4 text-left"
    >
      <SectionLabel>Your health ID (HIN)</SectionLabel>
      <div className="flex items-center justify-between gap-3">
        <p className="type-h4 break-all text-fg-heading">{hin || "—"}</p>
        {hin && (
          <ShareCopyButton text={hin} label="Copy" copiedMessage="HIN copied" icon={CopyIcon} />
        )}
      </div>
      <p className="type-caption text-fg-caption">
        Give this number at registration on your next visit so the facility can link your records to
        you.
      </p>
    </section>
  );
}
