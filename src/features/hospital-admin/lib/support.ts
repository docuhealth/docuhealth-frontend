import { z } from "zod";
import {
  attachmentProblem,
  type TicketCategory,
  ticketCategoryLabels,
  type TicketUrgency,
  ticketUrgencyLabels,
} from "@/lib/facility-tickets";

const required = (message: string) => z.string().trim().min(1, message);

/** The Send request form. */
export const ticketFormSchema = z.object({
  // Empty until one is picked, so the selects can start blank.
  category: z
    .string()
    .pipe(
      z.enum(
        Object.keys(ticketCategoryLabels) as [TicketCategory, ...TicketCategory[]],
        "Select an issue",
      ),
    ),
  title: required("Give your request a title"),
  description: required("Describe the issue"),
  urgency: z
    .string()
    .pipe(
      z.enum(
        Object.keys(ticketUrgencyLabels) as [TicketUrgency, ...TicketUrgency[]],
        "Select how urgent it is",
      ),
    ),
  attachment: z
    .instanceof(File)
    .nullable()
    .superRefine((file, context) => {
      const problem = file && attachmentProblem(file);
      if (problem) context.addIssue({ code: "custom", message: problem });
    }),
  emailReplies: z.boolean(),
});
export type TicketFormInput = z.input<typeof ticketFormSchema>;
export type TicketFormValues = z.output<typeof ticketFormSchema>;
