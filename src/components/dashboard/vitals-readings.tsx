import type { VitalSigns } from "@/lib/clinical";

/** A set of vital signs as a grid of readings, then the notes the nurse wrote with them. */
export function VitalsReadings({ vitals }: { vitals: VitalSigns }) {
  return (
    <div className="flex flex-col gap-3 py-2">
      {vitals.readings.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          {vitals.readings.map(({ label, value }) => (
            <div key={label} className="flex flex-col gap-0.5">
              <dt className="type-caption text-fg-caption">{label}</dt>
              <dd className="type-body-sm-medium text-fg-heading">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {vitals.notes && (
        <div className="flex flex-col gap-0.5 rounded-md bg-muted px-3 py-2">
          <p className="type-caption text-fg-caption">Notes</p>
          <p className="type-body-sm-regular whitespace-pre-line text-fg-heading">{vitals.notes}</p>
        </div>
      )}
    </div>
  );
}
