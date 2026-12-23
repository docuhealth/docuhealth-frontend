import { describe, expect, it } from "vitest";
import { reportLogoUrl } from "@/lib/report-logo";

const hospital = { id: "h1", name: "Lord Is Good", email: "", logoUrl: null };

describe("reportLogoUrl", () => {
  it("is the staff member's facility's when that's the hospital that ordered", () => {
    expect(reportLogoUrl(hospital, { id: "h1", name: "LIG", logoUrl: "a.png" })).toBe("a.png");
    expect(reportLogoUrl(hospital, { id: null, name: "lord is good ", logoUrl: "a.png" })).toBe(
      "a.png",
    );
  });

  it("is never another facility's", () => {
    expect(reportLogoUrl(hospital, { id: "lab", name: "City Lab", logoUrl: "a.png" })).toBeNull();
    expect(reportLogoUrl(hospital, undefined)).toBeNull();
  });

  it("is the order's own once the API sends it", () => {
    expect(reportLogoUrl({ ...hospital, logoUrl: "h.png" }, undefined)).toBe("h.png");
  });
});
