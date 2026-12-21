import { Checkbox } from "@/components/ui/checkbox";
import { FieldLabel } from "@/components/ui/field";
import type { RecordPart } from "@/features/patient/api/sharing";

/** "Select all" beside the field's label: ticks every part, or clears them once all are ticked. */
export function ShareSelectAll({
  parts,
  value,
  onChange,
}: {
  /** The parts that can be shared. */
  parts: RecordPart[];
  value: RecordPart[];
  onChange: (value: RecordPart[]) => void;
}) {
  const all = parts.length > 0 && parts.every((part) => value.includes(part));
  return (
    <div className="flex items-center gap-2">
      <Checkbox
        id="share-select-all"
        checked={all}
        onCheckedChange={() => onChange(all ? [] : [...parts])}
      />
      <FieldLabel htmlFor="share-select-all" className="type-caption-medium text-primary">
        Select all
      </FieldLabel>
    </div>
  );
}
