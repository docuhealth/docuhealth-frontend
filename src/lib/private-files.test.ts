import { describe, expect, it } from "vitest";
import { privateFiles } from "@/lib/private-files";

describe("privateFiles", () => {
  it("names a file without its link's signature", () => {
    expect(
      privateFiles(["https://files.example/a/chest%20view.png?token=secret.sig/x"], "scan-1"),
    ).toEqual([
      {
        id: "scan-1-0",
        name: "chest view.png",
        kind: "images",
        url: "https://files.example/a/chest%20view.png?token=secret.sig/x",
      },
    ]);
  });

  it("keeps a file whose link couldn't be made, and tells a PDF apart", () => {
    const files = privateFiles(
      [{ url: null, filename: "left.png" }, { url: "https://files.example/r.pdf?token=1" }, null],
      "s",
    );
    expect(files.map(({ name, kind, url }) => [name, kind, url])).toEqual([
      ["left.png", "images", null],
      ["r.pdf", "pdf", "https://files.example/r.pdf?token=1"],
    ]);
    expect(privateFiles(null, "s")).toEqual([]);
  });

  /** As the API lists a scan's files: random names, with or without a useful content type. */
  const stored = (filename: string, content_type: string) => ({
    filename,
    content_type,
    url: `https://files.example/${filename}?sig=1`,
  });

  it("names a scan's files after the scan, numbering those of the same format", () => {
    const files = privateFiles(
      [
        stored("a8f3.png", "image/png"),
        stored("77e0.pdf", "application/pdf"),
        stored("c0ff.jpg", "image/jpeg"),
      ],
      "s",
      "Chest CT",
    );
    expect(files.map((file) => file.name)).toEqual([
      "Chest CT · Image 1",
      "Chest CT · PDF",
      "Chest CT · Image 2",
    ]);
    expect(files[2]!.url).toBe("https://files.example/c0ff.jpg?sig=1");
    expect(privateFiles([stored("77e0.pdf", "application/pdf")], "s", "")[0]!.name).toBe("PDF");
  });

  it.each([
    ["a DICOM", "1.dcm", "application/dicom", "DICOM", "file"],
    ["a DICOM sent without its type", "1.dcm", "application/octet-stream", "DICOM", "file"],
    ["a video", "1.mp4", "video/mp4", "Video", "file"],
    ["a picture few browsers show", "1.tif", "image/tiff", "Image", "file"],
    ["a picture without an ending", "1", "image/webp", "Image", "images"],
    ["a file it can't tell", "1", "application/octet-stream", "File", "file"],
  ])("only calls a picture what a browser can show: %s", (_, filename, type, format, kind) => {
    expect(privateFiles([stored(filename, type)], "s", "Scan")[0]).toMatchObject({
      name: `Scan · ${format}`,
      kind,
    });
  });
});
