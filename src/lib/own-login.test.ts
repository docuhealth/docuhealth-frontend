import { describe, expect, it } from "vitest";
import { ownLoginFor } from "@/lib/own-login";

const now = new Date(2026, 11, 23);

describe("ownLoginFor", () => {
  it("is for dependants from their 13th birthday", () => {
    expect(ownLoginFor("2013-12-24", now)).toBeNull();
    expect(ownLoginFor("2013-12-23", now)).toMatchObject({ teen: true, change: "Child → Teen" });
    expect(ownLoginFor("", now)).toBeNull();
  });

  it("calls someone of 18 an adult", () => {
    expect(ownLoginFor("2008-12-23", now)).toMatchObject({ teen: false, change: "Child → Adult" });
  });

  it("never promises the guardian access the API ends", () => {
    expect(ownLoginFor("2013-01-01", now)?.guardianKeepsAccess).toBe(false);
  });
});
