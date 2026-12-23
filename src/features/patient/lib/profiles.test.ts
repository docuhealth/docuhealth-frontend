import { beforeEach, describe, expect, it } from "vitest";
import type { Dependant, ProxyGrant } from "@/features/patient/api/family";
import {
  ageMonthsLabel,
  bannerLine,
  dependantLine,
  growthLine,
  pageAccess,
  resolveProfile,
  type ViewedPerson,
} from "@/features/patient/lib/profiles";
import { useActiveProfileStore } from "@/stores/active-profile-store";

const now = new Date("2026-12-01T12:00:00Z");

const damilola: Dependant = {
  hin: "55120934",
  firstName: "Damilola",
  name: "Damilola Adeyemi",
  middleName: null,
  dob: "2020-10-20",
  gender: "male",
  relationship: "father",
  isPrimaryContact: true,
  canConsent: true,
};

const person = (hin: string, firstName: string, gender: "female" | "male" = "female") => ({
  hin,
  firstName,
  name: `${firstName} Adeyemi`,
  gender,
  dob: "1962-09-03",
});

const grant = (overrides: Partial<ProxyGrant>): ProxyGrant => ({
  id: "grant-grace",
  patient: person("55190221", "Grace"),
  proxy: person("1234567890123", "Chinonso", "male"),
  grantedBy: person("55190221", "Grace"),
  relationship: "Child",
  powers: ["view", "book", "message"],
  durationDays: 180,
  status: "accepted",
  createdAt: "2026-11-01T12:00:00Z",
  acceptedAt: "2026-11-01T12:00:00Z",
  endsAt: "2027-05-01T12:00:00Z",
  ...overrides,
});

describe("resolveProfile", () => {
  it("is the patient themselves, or loading until the lists arrive", () => {
    expect(resolveProfile({ kind: "self" }, undefined, undefined, now)).toBe("self");
    expect(resolveProfile({ kind: "dependant", hin: "55120934" }, undefined, [], now)).toBe(
      "loading",
    );
    expect(
      resolveProfile(
        { kind: "proxy", grantId: "grant-grace", hin: "55190221" },
        [],
        undefined,
        now,
      ),
    ).toBe("loading");
  });

  it("finds a dependant by HIN, and an accepted, unexpired grant by id", () => {
    const viewed = resolveProfile({ kind: "dependant", hin: "55120934" }, [damilola], [], now);
    expect(viewed).toMatchObject({ kind: "dependant", hin: "55120934", firstName: "Damilola" });
    const proxy = resolveProfile(
      { kind: "proxy", grantId: "grant-grace", hin: "55190221" },
      [],
      [grant({})],
      now,
    );
    expect(proxy).toMatchObject({
      kind: "proxy",
      hin: "55190221",
      powers: ["view", "book", "message"],
    });
  });

  it("goes back to self when the person or grant is gone", () => {
    expect(resolveProfile({ kind: "dependant", hin: "000" }, [damilola], [], now)).toBe("self");
    for (const gone of [
      grant({ status: "pending" }),
      grant({ status: "ended" }),
      grant({ endsAt: "2026-11-30T12:00:00Z" }),
    ]) {
      expect(
        resolveProfile({ kind: "proxy", grantId: "grant-grace", hin: "55190221" }, [], [gone], now),
      ).toBe("self");
    }
  });
});

describe("pageAccess", () => {
  const child = resolveProfile(
    { kind: "dependant", hin: "55120934" },
    [damilola],
    [],
    now,
  ) as ViewedPerson;
  const grace = resolveProfile(
    { kind: "proxy", grantId: "grant-grace", hin: "55190221" },
    [],
    [grant({})],
    now,
  ) as ViewedPerson;

  it("shows a dependant's home, the record pages read with X-Acting-For and the patient's own account pages", () => {
    for (const path of [
      "/patient",
      "/patient/",
      "/patient/health",
      "/patient/health/conditions",
      "/patient/health/visits/901",
      "/patient/health/results",
      "/patient/health/growth",
      "/patient/health/medications",
      "/patient/health/vitals",
      "/patient/appointments",
      "/patient/appointments/appt-dami",
      "/patient/messages",
      "/patient/family",
      "/patient/settings",
    ]) {
      expect(pageAccess(path, child)).toBe("show");
    }
  });

  it("holds back pages the API doesn't serve for someone else yet", () => {
    for (const path of ["/patient/health/immunizations", "/patient/bills"]) {
      expect(pageAccess(path, child)).toBe("not-yet");
    }
  });

  it("shows a proxy the record pages, and tells them what wasn't shared", () => {
    expect(pageAccess("/patient", grace)).toBe("show");
    expect(pageAccess("/patient/health/results", grace)).toBe("show");
    expect(pageAccess("/patient/appointments", grace)).toBe("show");
    expect(pageAccess("/patient/bills", grace)).toBe("not-shared");
    expect(pageAccess("/patient/sharing", grace)).toBe("not-shared");
    // Grace may message for the patient; without that power Messages wasn't shared.
    expect(pageAccess("/patient/messages", grace)).toBe("show");
    expect(pageAccess("/patient/messages", { ...grace, powers: ["view"] })).toBe("not-shared");
    expect(pageAccess("/patient/health/allergies", grace)).toBe("show");
    expect(pageAccess("/patient/health/immunizations", grace)).toBe("not-yet");
    const noView = { ...grace, powers: [] };
    expect(pageAccess("/patient/health/results", noView)).toBe("not-shared");
  });
});

describe("lines", () => {
  it("describes the person", () => {
    expect(dependantLine(damilola, now)).toBe("Your child · 6 years");
    // From the relationship, not the age: an adult child is still "Your child".
    const adult = { ...damilola, dob: "1990-01-01", relationship: "Mother" };
    expect(dependantLine(adult, now)).toBe("Your child · 36 years");
    expect(dependantLine({ ...damilola, relationship: "aunt_uncle" }, now)).toBe(
      "Your nephew · 6 years",
    );
    expect(dependantLine({ ...damilola, relationship: "legal_guardian" }, now)).toBe(
      "Your ward · 6 years",
    );
    expect(dependantLine({ ...damilola, relationship: null }, now)).toBe(
      "Your dependent · 6 years",
    );
    const child = resolveProfile(
      { kind: "dependant", hin: "55120934" },
      [damilola],
      [],
      now,
    ) as ViewedPerson;
    expect(bannerLine(child, now)).toBe("Dependent · 6 years · HIN 55120934");
    const grace = resolveProfile(
      { kind: "proxy", grantId: "grant-grace", hin: "55190221" },
      [],
      [grant({})],
      now,
    ) as ViewedPerson;
    expect(bannerLine(grace, now)).toBe(
      "You are their child · HIN 55190221 · Access until 1 May 2027",
    );
  });

  it("sums up growth and labels ages", () => {
    expect(
      growthLine({
        weight: { unit: "kg", percentile: 50, points: [{ ageYears: 6, value: 20.4 }] },
        height: { unit: "cm", percentile: 55, points: [{ ageYears: 6, value: 116 }] },
        bmi: { unit: "kg/m²", percentile: null, points: [] },
      }),
    ).toBe("20.4 kg · 116 cm · 50th percentile");
    expect(ageMonthsLabel(6)).toBe("6m");
    expect(ageMonthsLabel(24)).toBe("2y");
  });
});

describe("active profile store", () => {
  beforeEach(() => useActiveProfileStore.getState().reset());

  it("keeps the choice for this tab only, and forgets it on reset", () => {
    useActiveProfileStore.getState().switchTo("me", { kind: "dependant", hin: "55120934" });
    expect(sessionStorage.getItem("docuhealth.active-profile")).toContain("55120934");
    expect(localStorage.getItem("docuhealth.active-profile")).toBeNull();
    useActiveProfileStore.getState().reset();
    expect(useActiveProfileStore.getState().profile).toEqual({ kind: "self" });
    expect(sessionStorage.getItem("docuhealth.active-profile")).toBeNull();
  });
});
