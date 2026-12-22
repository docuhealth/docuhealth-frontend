import { describe, expect, it } from "vitest";
import type { ProxyGrant } from "@/features/patient/api/family";
import type { AccessEvent, Share } from "@/features/patient/api/sharing";
import {
  acceptLine,
  accessEventName,
  accessEventLine,
  accessEventTag,
  accessEventWhen,
  accessFacilities,
  actingProxies,
  activeSharesBanner,
  closestEditDuration,
  editEndHint,
  editEnds,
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
  sharedItems,
  shareStatus,
  sortShares,
} from "@/features/patient/lib/sharing";

const now = new Date("2026-11-26T12:00:00Z");

const share = (id: string, fields: Partial<Share>): Share => ({
  id,
  recipient: { id: "doc-okafor", name: "Dr. Adaeze Okafor", role: null, photoUrl: null },
  facility: { id: "hosp-abc", name: "ABC Hospital", area: null },
  items: ["visit_summaries", "medications"],
  access: "view",
  reason: null,
  status: "active",
  createdAt: "2026-11-01T10:00:00Z",
  expiresAt: "2026-12-02T10:00:00Z",
  stoppedAt: null,
  sharedBy: null,
  acceptedAt: "2026-11-01T11:00:00Z",
  lastViewedAt: null,
  ...fields,
});

describe("shareStatus", () => {
  it("is active, ending soon within 3 days, and ended once stopped or past expiry", () => {
    expect(shareStatus(share("a", {}), now)).toBe("active");
    expect(shareStatus(share("b", { expiresAt: "2026-11-28T10:00:00Z" }), now)).toBe("expiring");
    expect(shareStatus(share("c", { expiresAt: "2026-11-20T10:00:00Z" }), now)).toBe("ended");
    expect(shareStatus(share("d", { stoppedAt: "2026-11-25T10:00:00Z" }), now)).toBe("ended");
    expect(shareStatus(share("e", { status: "expired" }), now)).toBe("ended");
  });
});

describe("sortShares", () => {
  it("puts running shares ending soonest first, and keeps ended ones apart", () => {
    const { running, ended } = sortShares(
      [
        share("later", {}),
        share("stopped", { status: "stopped", stoppedAt: "2026-11-25T10:00:00Z" }),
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
    expect(sharedItems(["lab_results", "radiology"])).toBe("Lab results, Radiology reports");
  });

  it("names the facility with its area when known", () => {
    expect(facilityLabel({ name: "ABC Hospital", area: "Ikeja" })).toBe("ABC Hospital, Ikeja");
    expect(facilityLabel({ name: "Reddington Hospital", area: null })).toBe("Reddington Hospital");
  });

  it("splits the access code and writes the expiry in full", () => {
    expect(formatAccessCode("7K492Q")).toBe("7K4-92Q");
    expect(formatExpiry("2026-10-29T10:00:00Z")).toBe("29 October 2026");
  });
});

const event = (id: string, fields: Partial<AccessEvent>): AccessEvent => ({
  id,
  action: "record_viewed",
  viewer: { name: "Dr. John Doe", role: null },
  actor: null,
  byPatient: false,
  facility: "Garki Hospital",
  facilityId: "hosp-garki",
  shareId: "share-1",
  viaShare: true,
  kind: null,
  shareReason: null,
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
    share("stopped", { status: "stopped", stoppedAt: "2026-03-02T10:00:00" }),
    share("waiting", {
      acceptedAt: null,
      createdAt: "2026-11-24T10:00:00Z",
      expiresAt: "2027-01-20T10:00:00Z",
    }),
  ];

  it("counts and filters them, running first", () => {
    expect(shareCounts(shares, now)).toEqual({ all: 4, active: 2, expired: 1, stopped: 1 });
    expect(filterShares(shares, "all", now).map((each) => each.id)).toEqual([
      "running",
      "waiting",
      "ended",
      "stopped",
    ]);
    expect(filterShares(shares, "stopped", now).map((each) => each.id)).toEqual(["stopped"]);
    expect(sharesSummary({ active: 1, expired: 3, stopped: 0, lastAccessedAt: null })).toBe(
      "1 active · 3 expired",
    );
    expect(sharesSummary({ active: 0, expired: 0, stopped: 0, lastAccessedAt: null })).toBe(
      "None yet",
    );
  });

  it("tags and dates each", () => {
    const [ended, running, stopped, waiting] = shares as [Share, Share, Share, Share];
    expect(shareTag(running, now)).toEqual({ tone: "success", label: "Active" });
    expect(shareTag(ended, now).label).toBe("Expired");
    expect(shareTag(stopped, now)).toEqual({ tone: "error", label: "Stopped" });
    expect(acceptLine(waiting, now)).toBe(
      "Not yet accepted · the access code works until 1 Dec 2026",
    );
    expect(acceptLine(waiting, new Date("2026-12-05T10:00:00Z"))).toMatch(/Not accepted in time/);
    expect(acceptLine(running, now)).toBeNull();
    expect(shareLine(running, now)).toBe("Ends 21 Dec 2026 · View only");
    expect(shareLine(ended, now)).toBe("Ended 30 Jun 2026");
    expect(shareLine(stopped, now)).toBe("Stopped · 2 Mar 2026");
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
    expect(includedParts(["lab_results", "medications"])).toBe("Lab results, medications");
  });
});

describe("Edit access", () => {
  it("starts from the share's own length", () => {
    expect(closestEditDuration(share("a", { expiresAt: "2026-12-31T10:00:00Z" }))).toBe("60d");
    expect(closestEditDuration(share("b", { expiresAt: "2027-11-01T10:00:00Z" }))).toBe("1y");
  });

  it("counts a new length from when it was shared", () => {
    const running = share("a", {});
    expect(editEnds(running, "30d").toISOString()).toBe("2026-12-01T10:00:00.000Z");
    expect(editEndHint(running, "60d", now)).toBe(
      "Counted from when you shared it, access will end on 31 Dec 2026. You can stop sharing at any time.",
    );
    expect(editEndHint(running, "30d", new Date("2026-12-10T10:00:00Z"))).toBe(
      "That would end the share already. Stop sharing instead.",
    );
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
    expect(lastViewedLine("2026-09-29T08:40:00")).toBe("Last viewed 29 Sep 2026");
    expect(lastViewedLine(null)).toBe("No views yet");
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
    event("old", { facility: "LUTH", facilityId: "hosp-luth", at: "2026-09-01T10:00:00" }),
    event("new", {}),
    event("you", {
      byPatient: true,
      action: "share_created",
      viewer: { name: "Chinonso Okafor", role: null },
      actor: { hin: "me", name: "Chinonso Okafor" },
      shareReason: "Second opinion",
      at: "2026-09-29T09:00:00",
    }),
  ];

  it("lists the facilities it holds once each", () => {
    expect(accessFacilities(events)).toEqual([
      { id: "hosp-luth", name: "LUTH" },
      { id: "hosp-garki", name: "Garki Hospital" },
    ]);
  });

  it("tells a direct open from a read through a share, by day", () => {
    const direct = event("direct", { viaShare: false, shareId: null });
    expect(accessEventLine(direct)).toBe("Opened your record · Garki Hospital");
    expect(accessEventWhen(direct)).toBe("29 Sep 2026");
    expect(accessEventLine(event("labs", { kind: "lab_results" }))).toBe(
      "Viewed the lab results you shared · Garki Hospital",
    );
    expect(accessEventLine(event("chat", { action: "conversation_viewed", viaShare: false }))).toBe(
      "Opened your chat · Garki Hospital",
    );
    expect(accessEventWhen(events[2]!)).toBe("29 Sep 2026, 9:00 AM");
  });

  it("names and tags each event", () => {
    const [, viewed, you] = events as [AccessEvent, AccessEvent, AccessEvent];
    expect(accessEventName(you, "me")).toBe("You");
    expect(accessEventName(viewed, "me")).toBe("Dr. John Doe");
    expect(accessEventLine(you)).toBe("Garki Hospital · Second opinion");
    expect(accessEventTag(viewed).label).toBe("Opened");
    expect(accessEventTag(event("2", { action: "record_dispensed" })).label).toBe("Dispensed");
    expect(accessEventTag(you).label).toBe("Shared");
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
