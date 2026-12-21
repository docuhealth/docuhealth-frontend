import { planStatusLabels, priorityLabels } from "@/features/clinical/lib/care-plans";
import { frequencyOf } from "@/lib/clinical";

import type { FormField } from "@/features/clinical/lib/form-fields";

// The boxes each part of a care plan's add and edit forms asks for.

export const planFields: FormField[] = [
  { name: "name", label: "Plan name", required: true },
  { name: "status", label: "Status", kind: "select", options: planStatusLabels, required: true },
];

export const problemFields: FormField[] = [
  {
    name: "description",
    label: "Problem",
    placeholder: "e.g. Risk of pressure sores",
    required: true,
  },
  { name: "priority", label: "Priority", kind: "select", options: priorityLabels },
];

export const goalFields: FormField[] = [
  {
    name: "description",
    label: "Goal",
    placeholder: "e.g. Skin stays intact through the stay",
    required: true,
  },
  { name: "target", label: "Target", placeholder: "e.g. No redness on the sacrum" },
  { name: "timeframe", label: "Timeframe", placeholder: "e.g. By discharge" },
  { name: "note", label: "Note", kind: "textarea", placeholder: "Anything else to know" },
];

/** How often an intervention is done: the API's codes, most used first, in words. */
const interventionFrequencies = Object.fromEntries(
  [
    "od",
    "bd",
    "tds",
    "qid",
    "q1h",
    "q2h",
    "q3h",
    "q4h",
    "q6h",
    "q8h",
    "q12h",
    "q24h",
    "mane",
    "nocte",
    "prn",
    "stat",
    "once",
    "alt_days",
    "weekly",
    "monthly",
  ].map((code) => [code, frequencyOf(code) ?? code]),
);

export const interventionFields: FormField[] = [
  {
    name: "description",
    label: "Intervention",
    placeholder: "e.g. Turn every 2 hours",
    required: true,
  },
  { name: "frequency", label: "How often", kind: "select", options: interventionFrequencies },
];
