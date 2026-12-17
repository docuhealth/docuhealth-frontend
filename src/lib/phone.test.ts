import { describe, expect, it } from "vitest";
import { isNigerianMobile, toNigerianE164 } from "@/lib/phone";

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

describe("toNigerianE164", () => {
  it("puts a Nigerian mobile in the +234 form the API stores", () => {
    expect(toNigerianE164("0803 123 4567")).toBe("+2348031234567");
    expect(toNigerianE164("2348031234567")).toBe("+2348031234567");
    expect(toNigerianE164("+234 (803) 123-4567")).toBe("+2348031234567");
  });

  it("leaves anything else as typed", () => {
    expect(toNigerianE164(" +44 7700 900123 ")).toBe("+44 7700 900123");
    expect(toNigerianE164("0803")).toBe("0803");
  });
});
