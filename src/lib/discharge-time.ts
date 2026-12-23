import { z } from "zod";
import { env } from "@/env";
import { fromIsoDate, toIsoDate } from "@/lib/date-input";

// When the patient was discharged, on the doctor's discharge form and the nurse's checklist.

/**
 * TODO(api): neither discharge form takes the time of discharge: the API stamps its own. Until
 * one does, only the mock dev server lets staff change it, so a corrected time is never lost.
 */
export const canEditDischargeTime = () => import.meta.env.DEV && env.VITE_ENABLE_MOCKS;

/** A date and a time, both needed, no later than now. */
export const dischargeTimeSchema = z
  .object({ date: z.string(), time: z.string() })
  .superRefine((at, context) => {
    if (!at.date) {
      context.addIssue({ code: "custom", path: ["date"], message: "Enter the date" });
    }
    if (!at.time) {
      context.addIssue({ code: "custom", path: ["time"], message: "Enter the time" });
    }
    if (at.date && at.time && dischargeMoment(at) > new Date()) {
      const today = at.date === toIsoDate(new Date());
      context.addIssue({
        code: "custom",
        path: [today ? "time" : "date"],
        message: "This can’t be in the future",
      });
    }
  });
export type DischargeTime = z.infer<typeof dischargeTimeSchema>;

const pad = (n: number) => String(n).padStart(2, "0");

/** The date and time to start the form with. */
export const dischargeTimeOf = (now: Date): DischargeTime => ({
  date: toIsoDate(now),
  time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
});

export function dischargeMoment({ date, time }: DischargeTime) {
  const moment = fromIsoDate(date);
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  moment.setHours(hours, minutes);
  return moment;
}

/** What to send: the time staff gave, once it can be changed. */
export const dischargeTimeRequest = (at: DischargeTime) =>
  canEditDischargeTime() ? { discharge_date: dischargeMoment(at).toISOString() } : {};
