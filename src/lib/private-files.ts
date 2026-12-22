// Patients' and applicants' files are private: each read gives a new link that works for 15
// minutes (22 Dec handoff). So a link is used from the latest reply, never stored, and never used
// as a key.

/** A file as a reply lists it. `url` is null when the API couldn't make a link for it. */
export type PrivateFile = {
  /** Its place in the reply: the link itself changes on every read. */
  id: string;
  name: string;
  kind: "images" | "pdf";
  url: string | null;
};

/** For a query whose reply has file links: read again before they expire, while it's on screen. */
export const FRESH_LINKS = { refetchInterval: 10 * 60_000 } as const;

const textOf = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim() : null;

/** The last part of a link's path, without its signature: "chest.png". */
function nameInUrl(url: string) {
  const last = url.split(/[?#]/)[0]!.split("/").pop() ?? "";
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}

/** A reply's `attachments` (each a link, or an object with its `url`) as files. */
export function privateFiles(attachments: unknown, idPrefix: string): PrivateFile[] {
  if (!Array.isArray(attachments)) return [];
  return attachments.flatMap((attachment: unknown, index): PrivateFile[] => {
    if (!attachment || (typeof attachment !== "string" && typeof attachment !== "object")) {
      return [];
    }
    const file: Record<string, unknown> =
      typeof attachment === "string" ? { url: attachment } : { ...attachment };
    const url = textOf(file.url) ?? textOf(file.file) ?? textOf(file.file_url);
    const inUrl = url && !url.startsWith("data:") ? nameInUrl(url) : null;
    const name = textOf(file.filename) ?? textOf(file.name) ?? (inUrl || `File ${index + 1}`);
    const isPdf =
      file.content_type === "application/pdf" ||
      /\.pdf$/i.test(name) ||
      /\.pdf$/i.test(inUrl ?? "");
    return [{ id: `${idPrefix}-${index}`, name, kind: isPdf ? "pdf" : "images", url }];
  });
}
