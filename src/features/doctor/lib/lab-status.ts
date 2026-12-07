// A lab test's progress, in words and colour, as the doctor's lab lists show it.

type Tone = "warning" | "info" | "success" | "error";
type Label = { label: string; tone: Tone };

/** The ordered test's status (`LabTestOrderItem.status`). */
const testStatus: Record<string, Label> = {
  pending: { label: "Waiting for the lab", tone: "warning" },
  in_progress: { label: "In progress", tone: "info" },
  sample_collected: { label: "Sample taken", tone: "info" },
  result_ready: { label: "Awaiting lab approval", tone: "info" },
  result_accepted_by_lab_admin: { label: "Ready for your review", tone: "warning" },
  result_accepted_by_doctor: { label: "Reviewed", tone: "success" },
  rejected: { label: "Rejected", tone: "error" },
};

/** The result's own status (`LabTestResultRead.status`): the lab admin's check, then the doctor's. */
const resultStatus: Record<string, Label> = {
  pending: { label: "Not yet checked by the lab", tone: "info" },
  lab_admin_approved: { label: "Ready for your review", tone: "warning" },
  lab_admin_rejected: { label: "Sent back by the lab", tone: "error" },
  accepted: { label: "Reviewed", tone: "success" },
  rejected: { label: "Rejected", tone: "error" },
};

export const testStatusLabel = (status: string): Label =>
  testStatus[status] ?? { label: status, tone: "info" };

export const resultStatusLabel = (status: string): Label =>
  resultStatus[status] ?? { label: status, tone: "info" };
