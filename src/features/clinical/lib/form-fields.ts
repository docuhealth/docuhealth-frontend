/**
 * One box on a small record form (`FieldsDialog`): a line, a few lines, a date ("YYYY-MM-DD",
 * none after today), or a choice from `options` (code → words).
 */
export type FormField = {
  name: string;
  label: string;
  kind?: "text" | "textarea" | "select" | "date";
  placeholder?: string;
  required?: boolean;
  options?: Record<string, string>;
};
