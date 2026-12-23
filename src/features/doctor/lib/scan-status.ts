// Where an ordered scan stands, in words and colour, from its status and its report's.

type Tone = "warning" | "info" | "success" | "error";

const scanStatus: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "Waiting for radiology", tone: "warning" },
  in_progress: { label: "In progress", tone: "info" },
  image_collected: { label: "Images taken", tone: "info" },
  completed: { label: "Approved", tone: "success" },
  rejected: { label: "Rejected by radiology", tone: "error" },
};

/** `status` is the scan's; `report` its report's, once there is one (approved, pending, rejected). */
export function scanLabel(status: string, report: string | null): { label: string; tone: Tone } {
  if (status === "in_progress" || status === "image_collected") {
    if (report === "pending") return { label: "Awaiting the doctor’s review", tone: "warning" };
    if (report === "rejected") return { label: "Sent back to radiology", tone: "info" };
  }
  return scanStatus[status] ?? { label: status, tone: "info" };
}
