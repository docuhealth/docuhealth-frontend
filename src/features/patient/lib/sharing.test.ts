import { describe, expect, it } from "vitest";
import type { ProxyGrant } from "@/features/patient/api/family";
import type { AccessEvent, Share, SharingPerson } from "@/features/patient/api/pending-sharing";
import {
  accessEventTag,
  accessFacilities,
  actingProxies,
  activeSharesBanner,
  closestEditDuration,
  editEndHint,
  eventsAt,
  facilityAccessLine,
  facilityLabel,
  filterShares,
  includedParts,
  lastViewedLine,
  partCountLabel,
  proxiesLine,
  revokedPermissions,
  shareCounts,
  shareLine,
  sharePeriod,
  sharesSummary,
  shareTag,
  formatAccessCode,
  formatExpiry,
  peopleAt,
  sharedItems,
  shareStatus,
  sharingFacilities,
  sortShares,
} from "@/features/patient/lib/sharing";

const now = new Date("2026-11-26T12:00:00Z");

const share = (id: string, fields: Partial<Share>): Share => ({
  id,
  recipient: { id: null, name: "Dr. Adaeze Okafor", role: null, photoUrl: null },
  facility: { name: "ABC Hospital", area: "Ikeja" },
  items: ["health_summary", "medications"],
  access: "view",
  createdAt: "2026-11-01T10:00:00Z",
  expiresAt: "2026-12-02T10:00:00Z",
  stoppedAt: null,
  ...fields,
});

const person = (id: string, name: string, facility: string, role: string | null = null) =>
  ({ id, name, role, facility, facilityArea: null }) satisfies SharingPerson;

describe("shareStatus", () => {
  it("is active, ending soon within 3 days, and ended once stopped or past expiry", () => {
    expect(shareStatus(share("a", {}), now)).toBe("active");
    expect(shareStatus(share("b", { expiresAt: "2026-11-28T10:00:00Z" }), now)).toBe("expiring");
    expect(shareStatus(share("c", { expiresAt: "2026-11-20T10:00:00Z" }), now)).toBe("ended");
    expect(shareStatus(share("d", { stoppedAt: "2026-11-25T10:00:00Z" }), now)).toBe("ended");
  });
});

describe("sortShares", () => {
  it("puts running shares ending soonest first, and keeps ended ones apart", () => {
    const { running, ended } = sortShares(
      [
        share("later", {}),
        share("stopped", { stoppedAt: "2026-11-25T10:00:00Z" }),
        share("soon", { expiresAt: "2026-11-27T10:00:00Z" }),
      ],
      now,
    );
    expect(running.map((each) => each.id)).toEqual(["soon", "later"]);
    expect(ended.map((each) => each.id)).toEqual(["stopped"]);
  });
});

describe("labels", () => {
  it("names what a share holds, shortly", () => {
    expect(sharedItems(["health_summary", "medications"])).toBe("Health summary, Medications");
    expect(sharedItems(["lab_results", "allergies"])).toBe("Lab results, Allergies");
  });

  it("names the facility with its area when known", () => {
    expect(facilityLabel({ name: "ABC Hospital", area: "Ikeja" })).toBe("ABC Hospital, Ikeja");
    expect(facilityLabel({ name: "Reddington Hospital", area: null })).toBe("Reddington Hospital");
  });

  it("splits the access code and writes the expiry in full", () => {
    expect(formatAccessCode("7K492Q")).toBe("7K4 - 92Q");
    expect(formatExpiry("2026-10-29T10:00:00Z")).toBe("29 October 2026");
  });
});

describe("choosing who to share with", () => {
  const people = [
    person("1", "Dr. Adaeze Okafor", "ABC Hospital", "Consultant Physician"),
    person("2", "Dr. John Doe", "ABC Hospital", "Cardiologist"),
    person("3", "Dr. Kemi Bello", "Reddington Hospital"),
  ];

  it("offers the patient's facilities first, then any others with people", () => {
    expect(sharingFacilities(["LUTH", "ABC Hospital"], people)).toEqual([
      "LUTH",
      "ABC Hospital",
      "Reddington Hospital",
    ]);
  });

  it("finds people at the facility by name or role", () => {
    expect(peopleAt(people, "ABC Hospital", "").map((each) => each.id)).toEqual(["1", "2"]);
    expect(peopleAt(people, "ABC Hospital", "cardio").map((each) => each.id)).toEqual(["2"]);
    expect(peopleAt(people, "ABC Hospital", "bello")).toEqual([]);
  });
});

const event = (id: string, fields: Partial<AccessEvent>): AccessEvent => ({
  id,
  viewer: { name: "Dr. John Doe", role: null },
  facility: "Garki Hospital",
  place: "Garki Hospital, Abuja",
  action: "viewed",
  byPatient: false,
  at: "2026-09-29T08:40:00",
  ...fields,
});

const grant = (id: string, fields: Partial<ProxyGrant>): ProxyGrant => {
  const person = {
    hin: id,
    firstName: "Chidi",
    name: "Chidi Okonkwo",
    gender: "male",
    dob: "1990-01-01",
  } as const;
  return {
    id,
    patient: { ...person, hin: "me" },
    proxy: person,
    grantedBy: { ...person, hin: "me" },
    relationship: "Brother",
    powers: ["view"],
    durationDays: 30,
    status: "accepted",
    createdAt: "2026-08-01T10:00:00Z",
    acceptedAt: "2026-08-01T10:00:00Z",
    endsAt: "2026-12-31T10:00:00Z",
    ...fields,
  };
};

describe("Your shares", () => {
  const shares = [
    share("ended", { expiresAt: "2026-06-30T10:00:00" }),
    share("running", { expiresAt: "2026-12-21T10:00:00" }),
    share("stopped", { stoppedAt: "2026-03-02T10:00:00" }),
    share("dispensing", { access: "dispensing", expiresAt: "2026-05-12T10:00:00" }),
  ];

  it("counts and filters them, running first", () => {
    expect(shareCounts(shares, now)).toEqual({ all: 4, active: 1, expired: 3 });
    expect(filterShares(shares, "all", now).map((each) => each.id)).toEqual([
      "running",
      "ended",
      "dispensing",
      "stopped",
    ]);
    expect(filterShares(shares, "active", now).map((each) => each.id)).toEqual(["running"]);
    expect(sharesSummary(shares, now)).toBe("1 active · 3 expired");
    expect(sharesSummary([], now)).toBe("None yet");
  });

  it("tags and dates each", () => {
    const [ended, running, stopped, dispensing] = shares as [Share, Share, Share, Share];
    expect(shareTag(running, now)).toEqual({ tone: "success", label: "Active" });
    expect(shareTag(ended, now).label).toBe("Expired");
    expect(shareTag(stopped, now)).toEqual({ tone: "error", label: "Stopped" });
    expect(shareTag(dispensing, now).label).toBe("Dispensing");
    expect(shareLine(running, now)).toBe("Ends 21 Dec 2026 · View only");
    expect(shareLine(ended, now)).toBe("Ended 30 Jun 2026");
    expect(shareLine(stopped, now)).toBe("Stopped by you · 2 Mar 2026");
  });

  it("gives a share's period and what it includes", () => {
    const ended = share("e", {
      createdAt: "2026-06-01T10:00:00",
      expiresAt: "2026-06-30T10:00:00",
    });
    expect(sharePeriod(ended, now)).toBe("1 Jun - 30 Jun 2026");
    expect(sharePeriod(share("r", { createdAt: "2026-09-28T18:12:00" }), now)).toBe(
      "Since 28 Sep 2026",
    );
    expect(includedParts(["lab_results", "medications", "allergies"])).toBe(
      "Lab results, medications, allergies",
    );
  });
});

describe("Edit access", () => {
  it("starts from the length closest to what's left", () => {
    expect(closestEditDuration(share("a", { expiresAt: "2027-01-20T12:00:00Z" }), now)).toBe("60d");
    expect(closestEditDuration(share("b", { expiresAt: "2036-01-01T12:00:00Z" }), now)).toBe(
      "none",
    );
  });

  it("says when access will end", () => {
    expect(editEndHint("30d", new Date("2026-11-03T12:00:00"))).toBe(
      "Access will end on 3 Dec 2026. You can stop sharing at any time.",
    );
    expect(editEndHint("none", now)).toBe("Access lasts until you stop sharing.");
  });

  it("counts each part", () => {
    const counts = [
      { part: "lab_results", count: 12 },
      { part: "allergies", count: 1 },
    ] as const;
    expect(partCountLabel("lab_results", [...counts])).toBe("12 results");
    expect(partCountLabel("allergies", [...counts])).toBe("1 allergy");
    expect(partCountLabel("radiology", [...counts])).toBeNull();
  });
});

describe("Privacy & consent", () => {
  it("describes each facility's access", () => {
    const facility = {
      id: "abc",
      name: "ABC Hospital",
      area: "Ikeja",
      photoUrl: null,
      treatingSince: "2019-03-12",
      lastVisitAt: null,
      hasAccess: true,
    };
    expect(facilityAccessLine(facility)).toBe("Treating facility · since 2019");
    expect(
      facilityAccessLine({ ...facility, treatingSince: null, lastVisitAt: "2026-06-10T10:00:00" }),
    ).toBe("Last visit Jun 2026");
  });

  it("sums up proxies and the last view", () => {
    expect(
      actingProxies([grant("1", {}), grant("2", {}), grant("3", { status: "ended" })], now),
    ).toBe(2);
    expect(proxiesLine(2)).toBe("2 people can act for you");
    expect(proxiesLine(0)).toBe("No one can act for you");
    expect(lastViewedLine([event("1", {}), event("2", { at: "2026-09-01T10:00:00" })])).toBe(
      "Last viewed 29 Sep 2026",
    );
    expect(lastViewedLine([])).toBe("No views yet");
  });

  it("lists revoked facilities and ended proxies, latest first", () => {
    expect(
      revokedPermissions(
        [
          {
            id: "sn",
            name: "St. Nicholas Hospital",
            photoUrl: null,
            revokedAt: "2026-08-14T10:00:00Z",
          },
        ],
        [grant("1", { status: "ended", endsAt: "2026-07-02T10:00:00Z" }), grant("2", {})],
      ),
    ).toEqual([
      {
        id: "facility-sn",
        name: "St. Nicholas Hospital",
        photoUrl: null,
        detail: "Facility access",
        revokedAt: "2026-08-14T10:00:00Z",
      },
      {
        id: "proxy-1",
        name: "Chidi Okonkwo",
        photoUrl: null,
        detail: "Proxy access · Brother",
        revokedAt: "2026-07-02T10:00:00Z",
      },
    ]);
  });
});

describe("Access history", () => {
  const events = [
    event("old", { facility: "LUTH", at: "2026-09-01T10:00:00" }),
    event("new", {}),
    event("you", { byPatient: true, action: "shared", facility: "Garki Hospital" }),
  ];

  it("filters by facility, newest first, and offers the patient's facilities first", () => {
    expect(eventsAt(events, "LUTH").map((each) => each.id)).toEqual(["old"]);
    expect(eventsAt(events, null)[2]?.id).toBe("old");
    expect(accessFacilities(["ABC Hospital"], events)).toEqual([
      "ABC Hospital",
      "LUTH",
      "Garki Hospital",
    ]);
  });

  it("tags each event", () => {
    expect(accessEventTag(event("1", {})).label).toBe("Viewed");
    expect(accessEventTag(event("2", { action: "dispensing" })).label).toBe("Dispensing");
    expect(accessEventTag(event("3", { action: "shared" }))).toEqual({
      tone: "brand",
      label: "Shared",
    });
  });

  it("sums up the running shares", () => {
    const running = share("r", {
      recipient: { id: null, name: "Dr. John Doe", role: null, photoUrl: null },
      expiresAt: "2026-10-21T10:00:00",
    });
    expect(activeSharesBanner([running])).toEqual({
      title: "1 active share",
      detail: "Dr. John Doe · ends 21 Oct",
      shareId: "r",
    });
    expect(activeSharesBanner([])).toBeNull();
  });
});
