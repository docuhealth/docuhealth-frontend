import { CheckIcon } from "@phosphor-icons/react";

/** What a plan includes, ticked. */
export function PlanFeatures({ features }: { features: string[] }) {
  if (features.length === 0) return null;
  return (
    <ul className="flex flex-col gap-2">
      {features.map((feature) => (
        <li key={feature} className="flex items-start gap-2 type-body-sm-regular text-fg-body">
          <CheckIcon
            aria-hidden
            weight="bold"
            className="mt-0.5 size-4 shrink-0 text-success-500"
          />
          {feature}
        </li>
      ))}
    </ul>
  );
}
