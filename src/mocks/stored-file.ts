const contentTypes: Record<string, string> = {
  dcm: "application/dicom",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  mp4: "video/mp4",
  pdf: "application/pdf",
  png: "image/png",
  svg: "image/svg+xml",
};

/** A scan's file as the API lists it (`StoredFile`): its name is random, and its link expires. */
export function storedFile(ending: string, url?: string) {
  const id = Math.random().toString(36).slice(2, 12);
  const filename = `${id}.${ending}`;
  return {
    id,
    path: `scan_results/${filename}`,
    filename,
    content_type: contentTypes[ending] ?? "application/octet-stream",
    url: url ?? `https://files.docuhealth.example/scan_results/${filename}?signature=demo`,
  };
}
