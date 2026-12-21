import type { SharedRecord } from "@/features/shared-records/api/shared-records";

type LabValue = Extract<SharedRecord, { kind: "lab" }>["values"][number];

/** A lab result's values: name, value with its unit, and the normal range. */
export function SharedLabValues({ values }: { values: LabValue[] }) {
  if (values.length === 0) return null;
  return (
    <table className="w-full type-body-sm-regular">
      <thead>
        <tr className="border-b text-left text-fg-caption">
          <th className="py-1.5 pr-3 type-caption">Test</th>
          <th className="py-1.5 pr-3 type-caption">Result</th>
          <th className="py-1.5 type-caption">Normal range</th>
        </tr>
      </thead>
      <tbody>
        {values.map((value) => (
          <tr key={value.name} className="border-b last:border-b-0">
            <td className="py-1.5 pr-3 text-fg-heading">{value.name}</td>
            <td className="py-1.5 pr-3 text-fg-body">
              {[value.value, value.unit].filter(Boolean).join(" ")}
            </td>
            <td className="py-1.5 text-fg-caption">{value.range ?? "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
