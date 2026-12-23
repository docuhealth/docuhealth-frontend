import { toast } from "sonner";

// Printing, and the patient's downloads, are switched off for now. The code behind them is kept:
// set the switch to true to bring them back.

/** Every "Print out" / "Print" button. */
export const PRINTING: boolean = false;
/** Downloads other than a lab's results and a radiology report. */
export const OTHER_DOWNLOADS: boolean = false;

/** A click handler saying `what` is coming soon: `comingSoon("Printing")`. */
export const comingSoon = (what: string) => () => toast.info(`${what} is coming soon.`);
