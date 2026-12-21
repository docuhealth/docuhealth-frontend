import { Switch } from "@/components/ui/switch";
import type { PartCount } from "@/features/patient/api/pending-sharing";
import type { RecordPart } from "@/features/patient/api/sharing";
import { partCountLabel, recordPartLabels } from "@/features/patient/lib/sharing";

/** "What they can see": a switch per part the API can share (`parts`), with how many it holds. */
export function SharePartSwitches({
  parts,
  value,
  counts,
  onChange,
}: {
  parts: RecordPart[];
  value: RecordPart[];
  counts: PartCount[];
  onChange: (value: RecordPart[]) => void;
}) {
  return (
    <ul aria-label="What they can see" className="flex flex-col divide-y rounded-xl border bg-card">
      {parts.map((part) => {
        const id = `share-part-${part}`;
        const count = partCountLabel(part, counts);
        return (
          <li key={part} className="flex items-center gap-3 px-4 py-3">
            <label htmlFor={id} className="flex min-w-0 flex-1 cursor-pointer flex-col">
              <span className="type-body-sm-medium text-fg-heading">{recordPartLabels[part]}</span>
              {count && <span className="type-caption text-fg-caption">{count}</span>}
            </label>
            <Switch
              id={id}
              checked={value.includes(part)}
              onCheckedChange={(on) =>
                onChange(
                  on
                    ? parts.filter((each) => each === part || value.includes(each))
                    : value.filter((each) => each !== part),
                )
              }
            />
          </li>
        );
      })}
    </ul>
  );
}
