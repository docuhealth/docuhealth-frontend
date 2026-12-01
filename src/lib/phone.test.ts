import { describe, expect, it } from "vitest";
import { isNigerianMobile } from "@/lib/phone";

describe("isNigerianMobile", () => {
  it.each([
    "0803 123 4567",
    "08031234567",
    "+234 803 123 4567",
    "2348031234567",
    "+234-803-123-4567",
    "(0803) 123 4567",
  ])("takes %s", (number) => {
    expect(isNigerianMobile(number)).toBe(true);
  });

  it.each(["", "803 123 4567", "0803 123 456", "+44 7700 900123", "+234 0803 123 4567"])(
    "refuses %s",
    (number) => {
      expect(isNigerianMobile(number)).toBe(false);
    },
  );
});
