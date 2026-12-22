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
});
