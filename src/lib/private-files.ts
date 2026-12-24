// Patients' and applicants' files are private: each read gives a new link that works for 15
// minutes (22 Dec handoff). So a link is used from the latest reply, never stored, and never used
// as a key.

/** A file as a reply lists it. `url` is null when the API couldn't make a link for it. */
export type PrivateFile = {
  /** Its place in the reply: the link itself changes on every read. */
  id: string;
  name: string;
  /** A picture a browser can show, a PDF, or any other `file`: a DICOM, a video. */
  kind: "images" | "pdf" | "file";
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

type FileType = { format: string; kind: PrivateFile["kind"] };

/** What a file can be, told by its content type or, without a useful one, how its name ends. */
const fileTypes: (FileType & { type: RegExp; ending: RegExp })[] = [
  { format: "PDF", kind: "pdf", type: /^application\/pdf/i, ending: /\.pdf$/i },
  { format: "DICOM", kind: "file", type: /^application\/dicom/i, ending: /\.dcm$/i },
  { format: "Video", kind: "file", type: /^video\//i, ending: /\.(mp4|m4v|mov|webm)$/i },
  {
    format: "Image",
    kind: "images",
    type: /^image\/(avif|bmp|gif|jpe?g|png|svg|webp)/i,
    ending: /\.(avif|bmp|gif|jpe?g|png|svg|webp)$/i,
  },
  // The pictures most browsers can't show, such as HEIC and TIFF.
  { format: "Image", kind: "file", type: /^image\//i, ending: /\.(heic|heif|tiff?)$/i },
];

const typeOf = (contentType: string, names: string[]): FileType =>
  fileTypes.find(({ type }) => type.test(contentType)) ??
  fileTypes.find(({ ending }) => names.some((name) => ending.test(name))) ?? {
    format: "File",
    kind: "file",
  };

/**
 * A reply's `attachments` (each a link, or an object with its `url`) as files. A scan's files have
 * random names, so `label` (the scan's name) names them instead: "Chest CT · PDF", or
 * "Chest CT · Image 2" among several.
 */
export function privateFiles(
  attachments: unknown,
  idPrefix: string,
  label?: string,
): PrivateFile[] {
  if (!Array.isArray(attachments)) return [];
  const files = attachments.flatMap((attachment: unknown, index) => {
    if (!attachment || (typeof attachment !== "string" && typeof attachment !== "object")) {
      return [];
    }
    const file: Record<string, unknown> =
      typeof attachment === "string" ? { url: attachment } : { ...attachment };
    const url = textOf(file.url) ?? textOf(file.file) ?? textOf(file.file_url);
    const inUrl = url && !url.startsWith("data:") ? nameInUrl(url) : "";
    const name = textOf(file.filename) ?? textOf(file.name) ?? (inUrl || `File ${index + 1}`);
    const type = typeOf(textOf(file.content_type) ?? "", [name, inUrl]);
    return [{ id: `${idPrefix}-${index}`, name, type, url }];
  });
  return files.map(({ type, ...file }): PrivateFile => {
    if (label === undefined) return { ...file, kind: type.kind };
    const alike = files.filter((other) => other.type.format === type.format);
    const number = alike.length > 1 ? ` ${alike.findIndex(({ id }) => id === file.id) + 1}` : "";
    const name = [label, type.format + number].filter(Boolean).join(" · ");
    return { ...file, name, kind: type.kind };
  });
}
