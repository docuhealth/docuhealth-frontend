import { describe, expect, it } from "vitest";
import { helpArticles, searchArticles } from "@/features/patient/lib/help-articles";

describe("searchArticles", () => {
  it("keeps every article for an empty search", () => {
    expect(searchArticles(helpArticles, "  ")).toHaveLength(helpArticles.length);
  });

  it("matches every word, in the question or the answer, in any case", () => {
    const questions = searchArticles(helpArticles, "PROXY limit").map((a) => a.question);
    expect(questions).toEqual(["Can I limit what a proxy can do?"]);
    expect(searchArticles(helpArticles, "test results").map((a) => a.question)).toContain(
      "Where can I find my test results?",
    );
    expect(searchArticles(helpArticles, "zebra")).toEqual([]);
  });
});
