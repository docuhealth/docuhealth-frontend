import { toast } from "sonner";

// Printing, and the patient's downloads, are switched off for now. The code behind them is kept:
// set the switch to true to bring them back.

/** Every "Print out" / "Print" button. */
export const PRINTING: boolean = false;
/** Downloads other than a lab's results and a radiology report. */
export const OTHER_DOWNLOADS: boolean = false;

/**
 * A click handler for something that isn't built or that the API can't do yet, saying `what` is
 * coming soon: `comingSoon("Printing")`, `comingSoon("More filters", "are")`.
 */
export const comingSoon =
  (what: string, verb: "is" | "are" = "is") =>
  () =>
    toast.info(`${what} ${verb} coming soon.`);
