import { describe, expect, it } from "vitest";
import type { Activity, Device } from "@/features/patient/api/pending-settings";
import {
  activityLine,
  activityTitle,
  autoLockSummary,
  deviceLastActive,
  deviceLine,
  otherDevices,
  passwordSchema,
  contactChangeSchemas,
  detailsSchema,
  addressLine,
  maskedNin,
  passwordChecks,
  signInDetails,
  whenLabel,
} from "@/features/patient/lib/settings";

const now = new Date("2026-11-26T12:00:00");

const device = (fields: Partial<Device>): Device => ({
  id: "d",
  name: "iPad",
  kind: "tablet",
  system: "iPadOS 26.1",
  location: "Lagos",
  lastActiveAt: "2026-09-28T07:41:00",
  current: false,
  ...fields,
});

const signIn: Activity = {
  id: "a",
  kind: "sign_in",
  at: "2026-11-26T07:41:00",
  isNew: true,
  by: null,
  signIn: {
    deviceId: "d",
    device: "iPad",
    system: "iPadOS 26.1",
    location: "Lagos, Nigeria",
    method: "HIN + password",
    appVersion: "2.4.0",
  },
};

describe("settings", () => {
  it("says when, relative to today", () => {
    expect(whenLabel("2026-11-26T07:41:00", now)).toBe("Today, 7:41 AM");
    expect(whenLabel("2026-11-25T18:02:00", now)).toBe("Yesterday, 6:02 PM");
    expect(whenLabel("2026-09-28T07:41:00", now)).toBe("28 Sep 2026");
  });

  it("describes devices", () => {
    expect(deviceLine(device({ current: true }), now)).toBe("Lagos · Active now");
    expect(deviceLine(device({}), now)).toBe("Lagos · 28 Sep 2026");
    expect(deviceLine(device({ location: null }), now)).toBe("28 Sep 2026");
    expect(deviceLastActive(device({}), now)).toBe("Lagos · Last active 28 Sep 2026");
    expect(otherDevices([device({ id: "me", current: true }), device({})])).toHaveLength(1);
  });

  it("describes activity", () => {
    expect(activityTitle(signIn)).toBe("New sign-in on iPad");
    expect(activityTitle({ ...signIn, isNew: false })).toBe("Sign-in on iPad");
    expect(activityLine(signIn, now)).toBe("Today, 7:41 AM · Lagos");
    const shared: Activity = {
      ...signIn,
      kind: "record_shared",
      at: "2026-09-28T10:00:00",
      by: "Dr. John Doe",
      signIn: null,
    };
    expect(activityTitle(shared)).toBe("Record shared");
    expect(activityLine(shared, now)).toBe("28 Sep 2026 · Dr. John Doe");
    expect(signInDetails(signIn, now)).toEqual([
      ["Device", "iPad · iPadOS 26.1"],
      ["Location", "Lagos, Nigeria (approx.)"],
      ["Time", "Today, 7:41 AM"],
      ["Signed in with", "HIN + password"],
      ["App version", "2.4.0"],
    ]);
  });

  it("sums up auto-lock", () => {
    expect(autoLockSummary("5m")).toBe("After 5 minutes of inactivity");
    expect(autoLockSummary("immediately")).toBe("As soon as you leave the app");
  });

  it("shows the account's details", () => {
    expect(maskedNin("4821")).toBe("•••• ••• 4821");
    expect(addressLine({ street: "12 Admiralty Way", city: "Lekki", state: "Lagos" })).toBe(
      "12 Admiralty Way, Lekki, Lagos",
    );
    expect(addressLine({ street: null, city: null, state: null })).toBeNull();
  });

  it("checks the forms", () => {
    const details = (fields: Record<string, string>) =>
      detailsSchema.safeParse({
        gender: "male",
        street: "1 Way",
        city: "Lekki",
        state: "Lagos",
        emergencyName: "Ngozi Okafor",
        emergencyPhone: "+44 20 7946 0958",
        ...fields,
      }).success;
    // The emergency phone can be from any country.
    expect(details({})).toBe(true);
    expect(details({ street: "" })).toBe(false);
    expect(details({ emergencyName: "" })).toBe(false);
    expect(details({ emergencyPhone: "call me" })).toBe(false);
    const phone = (value: string, password = "secret") =>
      contactChangeSchemas.phone.safeParse({ value, password }).success;
    expect(phone("+234 803 123 4567")).toBe(true);
    expect(phone("+44 20 7946 0958")).toBe(false);
    expect(phone("0803 123 4567", "")).toBe(false);
    expect(contactChangeSchemas.email.safeParse({ value: "a@b.co", password: "x" }).success).toBe(
      true,
    );
    expect(contactChangeSchemas.email.safeParse({ value: "a@", password: "x" }).success).toBe(
      false,
    );
    const password = (
      currentPassword: string,
      newPassword: string,
      confirmPassword = newPassword,
    ) => passwordSchema.safeParse({ currentPassword, newPassword, confirmPassword }).success;
    expect(password("old-password", "new-password1!")).toBe(true);
    expect(password("old-password", "newpassword1")).toBe(false);
    expect(password("old-password", "nopassword!")).toBe(false);
    expect(password("old-password", "sh1!")).toBe(false);
    expect(password("old-password", "new-password1!", "other")).toBe(false);
    expect(password("same-password1!", "same-password1!")).toBe(false);
    expect(
      passwordChecks({ newPassword: "abcdefg1", confirmPassword: "abcdefg1" }).map((c) => c.met),
    ).toEqual([true, true, false, true]);
  });
});
