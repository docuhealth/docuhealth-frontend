// A lab test's progress, in words and colour, as every one of the doctor's lab lists shows it.

type Tone = "warning" | "info" | "success" | "error";
type Label = { label: string; tone: Tone };

/** The ordered test's status (`LabTestOrderItem.status`). */
const testStatus: Record<string, Label> = {
  pending: { label: "Waiting for the lab", tone: "warning" },
  in_progress: { label: "In progress", tone: "info" },
  sample_collected: { label: "Sample taken", tone: "info" },
  result_ready: { label: "Awaiting lab approval", tone: "info" },
  result_accepted_by_lab_admin: { label: "Ready for your review", tone: "warning" },
  result_accepted_by_doctor: { label: "Approved", tone: "success" },
  rejected: { label: "Rejected by the lab", tone: "error" },
};

/** A result that was refused stays on its test, in this status, while the lab redoes it. */
const sentBack: Record<string, Label> = {
  lab_admin_rejected: { label: "Being repeated by the lab", tone: "info" },
  rejected: { label: "Sent back to the lab", tone: "info" },
};

type LabTestStanding = { status: string; resultStatus: string | null };

const redoing = ({ status, resultStatus }: LabTestStanding) =>
  status === "in_progress" || status === "sample_collected"
    ? sentBack[resultStatus ?? ""]
    : undefined;

/** Where the test is: with the lab, waiting for the doctor, done, or being done again. */
export const labTestLabel = (test: LabTestStanding): Label =>
  redoing(test) ?? testStatus[test.status] ?? { label: test.status, tone: "info" };

/** Why the lab turned the test down, or its result was sent back; `null` for any other test. */
export const labTestReason = (test: LabTestStanding & { rejectionReason: string | null }) =>
  test.status === "rejected" || redoing(test) ? test.rejectionReason : null;
