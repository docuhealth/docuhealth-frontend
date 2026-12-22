import { screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "@/env";
import type * as Pending from "@/features/patient/api/pending-sharing";
import type { FacilityAccess, RevokedFacility } from "@/features/patient/api/pending-sharing";
import { RevokedPermissionsPage } from "@/features/patient/components/revoked-permissions-page";
import { ShareDetails } from "@/features/patient/components/share-details";
import { SharingPage } from "@/features/patient/components/sharing-page";
import { YourSharesPage } from "@/features/patient/components/your-shares-page";
import type { SharingTab } from "@/features/patient/lib/sharing";
import { server } from "@/mocks/node";
import { useAuthStore } from "@/stores/auth-store";
import { pickOption, renderWithRouter } from "@/test/render";

// Shares, codes and the access history are the real API, served here by MSW with what each test
// needs. The facilities with access, revoked access and part counts are TODO(api) pending data,
// handed to their queries; switching a facility's access isn't faked, so it fails as it would on
// staging. Proxies are the real API (the MSW family mock), overridden where a test needs one.
const pending = vi.hoisted(() => ({
  facilities: [] as unknown[],
  revoked: [] as unknown[],
}));

vi.mock("@/features/patient/api/pending-sharing", async (importOriginal) => {
  const actual = await importOriginal<typeof Pending>();
  return {
    ...actual,
    facilityAccessQuery: () => ({
      ...actual.facilityAccessQuery(),
      queryFn: () => Promise.resolve(pending.facilities as FacilityAccess[]),
    }),
    revokedFacilitiesQuery: () => ({
      ...actual.revokedFacilitiesQuery(),
      queryFn: () => Promise.resolve(pending.revoked as RevokedFacility[]),
    }),
    partCountsQuery: () => ({
      ...actual.partCountsQuery(),
      queryFn: () => Promise.resolve([{ part: "lab_results" as const, count: 12 }]),
    }),
  };
});

const api = (path: string) => `${env.VITE_API_URL}${path}`;
const page = (results: unknown[]) =>
  HttpResponse.json({ count: results.length, next: null, previous: null, results });

const daysFromNow = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString();
};

const me = { hin: "1234567890123", firstname: "Chinonso", lastname: "Okafor" };
const abc = { sqid: "hosp-abc", name: "ABC Hospital", type: "hospital" };
const garki = { sqid: "hosp-garki", name: "Garki Hospital", type: "hospital" };
const doctor = (sqid: string, firstname: string, lastname: string, specialization = "") => ({
  sqid,
  firstname,
  lastname,
  role: "doctor",
  specialization,
});
const okafor = doctor("doc-okafor", "Adaeze", "Okafor", "Internal medicine");
const doe = doctor("doc-doe", "John", "Doe", "Cardiology");
const bello = doctor("doc-bello", "Kemi", "Bello");

type ApiShare = ReturnType<typeof share>;
function share(sqid: string, fields: Record<string, unknown> = {}) {
  return {
    sqid,
    facility_info: abc,
    staff_info: okafor,
    kinds: ["visit_summaries", "medications"],
    reason: "",
    status: "active",
    starts_at: daysFromNow(-10),
    ends_at: daysFromNow(30),
    stopped_at: null as string | null,
    shared_by_info: me,
    accepted_at: daysFromNow(-9) as string | null,
    last_viewed_at: null as string | null,
    ...fields,
  };
}

function entry(sqid: string, fields: Record<string, unknown> = {}) {
  return {
    sqid,
    action: "record_viewed",
    via_share: true,
    staff_info: doe,
    actor_info: null,
    facility_info: garki,
    share_sqid: "share-1",
    share_reason: "",
    created_at: daysFromNow(-1),
    ...fields,
  };
}

/** What the tests' API was sent. */
let sent: { started: unknown[]; confirmed: unknown[]; changed: unknown[]; stopped: string[] };

/** Serves these shares and history, and records what's started, changed and stopped. */
function serve({
  shares = [],
  history = [],
  staff = [okafor, doe],
}: {
  shares?: ApiShare[];
  history?: unknown[];
  staff?: unknown[];
}) {
  const found = (sqid: unknown) => shares.find((each) => each.sqid === sqid);
  server.use(
    http.get(api("/api/auth/facilities/public"), () =>
      page([
        { sqid: "hosp-abc", name: "ABC Hospital", email: null, city: "Ikeja" },
        { sqid: "hosp-luth", name: "LUTH", email: null, city: "Idi-Araba" },
      ]),
    ),
    http.get(api("/api/patients/shares/staff"), ({ request }) => {
      const search = (new URL(request.url).searchParams.get("search") ?? "").toLowerCase();
      return page(
        (staff as (typeof okafor)[]).filter((each) =>
          `${each.firstname} ${each.lastname} ${each.specialization}`
            .toLowerCase()
            .includes(search),
        ),
      );
    }),
    http.get(api("/api/patients/shares/mine/kinds"), () =>
      HttpResponse.json([
        { code: "lab_results", label: "Lab results" },
        { code: "radiology_reports", label: "Radiology reports" },
        { code: "medications", label: "Medications" },
        { code: "visit_summaries", label: "Visit summaries" },
      ]),
    ),
    http.get(api("/api/patients/shares/mine/summary"), () =>
      HttpResponse.json({
        active: shares.filter((each) => each.status === "active").length,
        expired: shares.filter((each) => each.status === "expired").length,
        stopped: shares.filter((each) => each.status === "stopped").length,
        last_accessed_at:
          shares.flatMap((each) => (each.last_viewed_at ? [each.last_viewed_at] : []))[0] ?? null,
      }),
    ),
    http.get(api("/api/patients/shares/mine"), () => page(shares)),
    http.get(api("/api/patients/shares/mine/:sqid"), ({ params }) => {
      const one = found(params.sqid);
      return one
        ? HttpResponse.json(one)
        : HttpResponse.json({ detail: "Not found." }, { status: 404 });
    }),
    http.post(api("/api/patients/shares/mine"), async ({ request }) => {
      sent.started.push(await request.json());
      return HttpResponse.json(
        {
          sqid: "share-new",
          destination: "+234••••••4821",
          verify_phone_suggested: false,
          code_expires_at: daysFromNow(1),
        },
        { status: 201 },
      );
    }),
    http.post(api("/api/patients/shares/mine/:sqid/confirm"), async ({ request }) => {
      const { code } = (await request.json()) as { code: string };
      sent.confirmed.push(code);
      if (code !== "123456") {
        return HttpResponse.json({ code: ["That code isn’t right"] }, { status: 400 });
      }
      return HttpResponse.json({
        ...share("share-new", {
          staff_info: doe,
          ends_at: "2026-10-29T10:00:00",
          accepted_at: null,
        }),
        access_code: "7K492Q",
      });
    }),
    http.patch(api("/api/patients/shares/mine/:sqid"), async ({ params, request }) => {
      const change = (await request.json()) as Record<string, unknown>;
      sent.changed.push({ id: params.sqid, ...change });
      return HttpResponse.json({ ...found(params.sqid), ...change });
    }),
    http.post(api("/api/patients/shares/mine/:sqid/stop"), ({ params }) => {
      sent.stopped.push(String(params.sqid));
      return HttpResponse.json({
        ...found(params.sqid),
        status: "stopped",
        stopped_at: new Date().toISOString(),
      });
    }),
    http.get(api("/api/audits/access-history/mine"), ({ request }) => {
      const params = new URL(request.url).searchParams;
      const size = Number(params.get("size"));
      const start = (Number(params.get("page")) - 1) * size;
      const found = (history as { action: string; facility_info: { sqid: string } }[]).filter(
        (each) =>
          (!params.get("action") || each.action === params.get("action")) &&
          (!params.get("facility") || each.facility_info.sqid === params.get("facility")),
      );
      return HttpResponse.json({
        count: found.length,
        next: null,
        previous: null,
        results: found.slice(start, start + size),
      });
    }),
  );
}

function renderPage(tab: SharingTab = "share") {
  return renderWithRouter(<SharingPage tab={tab} onTab={() => {}} />);
}

beforeEach(() => {
  pending.facilities = [];
  pending.revoked = [];
  sent = { started: [], confirmed: [], changed: [], stopped: [] };
  serve({});
  useAuthStore.getState().setSession({
    accountType: "patient",
    actingAs: [{ as: "self" }],
    user: {
      id: "me",
      name: "Chinonso Okafor",
      email: "c@example.com",
      role: "patient",
      hin: me.hin,
    },
  });
});

describe("Sharing & privacy", () => {
  it("explains sharing and says nothing is shared yet", async () => {
    renderPage();
    expect(await screen.findByText("You’re not sharing your record")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Share your record securely" })).toBeInTheDocument();
    const how = screen.getByRole("region", { name: "How it works" });
    expect(how).toHaveTextContent("Choose who and what");
    expect(how).toHaveTextContent("Give them the code");
    expect(how).not.toHaveTextContent(/link/i);
  });

  it("lists active shares and asks before stopping one", async () => {
    serve({
      shares: [
        share("share-1"),
        share("share-2", {
          staff_info: bello,
          kinds: ["lab_results"],
          ends_at: daysFromNow(2),
        }),
        share("share-3", {
          staff_info: doctor("doc-tunde", "Tunde", "Balogun"),
          status: "stopped",
          stopped_at: daysFromNow(-3),
        }),
      ],
    });
    const { user } = renderPage();
    const first = await screen.findByRole("row", { name: "Dr. Adaeze Okafor" });
    expect(first).toHaveTextContent("ABC Hospital");
    expect(first).toHaveTextContent("Active");
    const kemi = screen.getByRole("row", { name: "Dr. Kemi Bello" });
    expect(kemi).toHaveTextContent("Lab results");
    expect(kemi).toHaveTextContent("Expires soon");
    expect(screen.queryByRole("row", { name: "Dr. Tunde Balogun" })).not.toBeInTheDocument();

    await user.click(
      within(kemi).getByRole("button", { name: "Stop sharing with Dr. Kemi Bello" }),
    );
    const confirm = await screen.findByRole("dialog", { name: "Stop sharing?" });
    await user.click(within(confirm).getByRole("button", { name: "Stop sharing" }));
    expect(
      await screen.findByText("You’ve stopped sharing with Dr. Kemi Bello."),
    ).toBeInTheDocument();
    expect(sent.stopped).toEqual(["share-2"]);
  });

  it("shares a record: who and what, the code, then the access code once", async () => {
    const { user } = renderPage();
    await user.click(await screen.findByRole("button", { name: "Share my record" }));
    const dialog = await screen.findByRole("dialog", { name: "Share my record" });

    // Only the kinds the API can share are offered.
    expect(
      await within(dialog).findByRole("checkbox", { name: "Lab results" }),
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole("checkbox", { name: "Allergies" })).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole("combobox", { name: /What facility/ }));
    await pickOption("ABC Hospital, Ikeja");
    await user.type(within(dialog).getByRole("searchbox", { name: "Search people" }), "cardio");
    await user.click(await within(dialog).findByRole("radio", { name: /Dr. John Doe/ }));
    expect(within(dialog).queryByRole("radio", { name: /Adaeze Okafor/ })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("checkbox", { name: "Lab results" }));
    await user.click(within(dialog).getByRole("combobox", { name: /How long/ }));
    expect(screen.queryByRole("option", { name: "7 days" })).not.toBeInTheDocument();
    await pickOption("90 days");
    await user.click(within(dialog).getByRole("button", { name: "Share record" }));

    const verify = await screen.findByRole("dialog", { name: "Verify account" });
    expect(sent.started).toEqual([{ staff: "doc-doe", kinds: ["lab_results"], duration_days: 90 }]);
    expect(verify).toHaveTextContent("Enter the code sent by SMS to +234••••••4821");

    const code = within(verify).getByRole("textbox", { name: "Verification code" });
    await user.type(code, "111111");
    await user.click(within(verify).getByRole("button", { name: "Verify" }));
    expect(await within(verify).findByText("That code isn’t right")).toBeInTheDocument();

    await user.clear(code);
    await user.type(code, "123456");
    await user.click(within(verify).getByRole("button", { name: "Verify" }));
    const done = await screen.findByRole("dialog", { name: "Record is ready to share" });
    expect(done).toHaveTextContent("Give Dr. John Doe this code. They enter it within 7 days");
    expect(within(done).getByRole("region", { name: "Access code" })).toHaveTextContent("7K4-92Q");
    expect(done).toHaveTextContent("This code won’t be shown again.");
    expect(within(done).queryByRole("button", { name: /link/i })).not.toBeInTheDocument();
  });

  it("shows that no one has opened the record", async () => {
    renderPage("history");
    expect(await screen.findByText("No one has opened your record yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Report it/ })).toBeInTheDocument();
  });

  it("lists the history newest first, filtered by facility and by what happened", async () => {
    serve({
      shares: [share("share-1", { staff_info: doe, facility_info: garki })],
      history: [
        entry("2", {
          action: "share_created",
          staff_info: null,
          actor_info: me,
          share_reason: "Second opinion",
          created_at: daysFromNow(-1),
        }),
        entry("1", { created_at: daysFromNow(-2) }),
        entry("3", {
          action: "record_dispensed",
          via_share: false,
          staff_info: {
            ...doe,
            sqid: "pharm",
            firstname: "Kemi",
            lastname: "Eze",
            role: "pharmacist",
          },
          facility_info: { sqid: "pharm-abc", name: "ABC Pharmacy", type: "pharmacy" },
          share_sqid: null,
          created_at: daysFromNow(-3),
        }),
      ],
    });
    const { user } = renderPage("history");
    const list = await screen.findByRole("list", { name: "Who opened your record" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("You");
    expect(rows[0]).toHaveTextContent("Garki Hospital · Second opinion");
    expect(rows[0]).toHaveTextContent("Shared");
    expect(rows[1]).toHaveTextContent("Dr. John Doe");
    expect(rows[1]).toHaveTextContent("Viewed what you shared");
    expect(rows[2]).toHaveTextContent("Dispensed");
    expect(screen.getByText("1 active share")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "ABC Pharmacy" }));
    const left = () => within(screen.getByRole("list", { name: "Who opened your record" }));
    await waitFor(() => expect(left().getAllByRole("listitem")).toHaveLength(1));
    await user.click(screen.getByRole("button", { name: "All facilities" }));
    await waitFor(() => expect(left().getAllByRole("listitem")).toHaveLength(3));
    await user.click(screen.getByRole("button", { name: "Opened" }));
    await waitFor(() => expect(left().getAllByRole("listitem")).toHaveLength(1));
  });

  it("shows staff opening the record and chats, skips unknown kinds, and pages back", async () => {
    const direct = { via_share: false, share_sqid: null, share_reason: null, kind: null };
    serve({
      history: [
        entry("open", { ...direct, created_at: daysFromNow(-1) }),
        entry("chat", { ...direct, action: "conversation_viewed", created_at: daysFromNow(-1) }),
        entry("new-kind", { ...direct, action: "something_new", created_at: daysFromNow(-1) }),
        ...Array.from({ length: 100 }, (_, index) =>
          entry(`old-${index}`, { ...direct, created_at: daysFromNow(-2 - index) }),
        ),
      ],
    });
    const { user } = renderPage("history");
    const list = await screen.findByRole("list", { name: "Who opened your record" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(99);
    expect(rows[0]).toHaveTextContent("Opened your record · Garki Hospital");
    expect(rows[1]).toHaveTextContent("Opened your chat");
    await user.click(screen.getByRole("button", { name: "Show earlier" }));
    await waitFor(() => expect(within(list).getAllByRole("listitem")).toHaveLength(102));
    expect(screen.queryByRole("button", { name: "Show earlier" })).not.toBeInTheDocument();
  });

  it("shows the facilities with access and the shares' counts", async () => {
    pending.facilities = [
      facility("abc", "ABC Hospital", "Ikeja", { treatingSince: "2019-03-12", hasAccess: true }),
    ];
    pending.revoked = [revoked];
    serve({
      shares: [
        share("share-1", { last_viewed_at: "2026-09-29T08:40:00Z" }),
        share("share-2", { status: "stopped", stopped_at: daysFromNow(-3) }),
      ],
    });
    renderPage("privacy");

    expect(await screen.findByRole("switch", { name: "ABC Hospital, Ikeja" })).toBeChecked();
    const rows = screen.getByRole("list", { name: "Sharing and permissions" });
    expect(await within(rows).findByText("1 active · 1 stopped")).toBeInTheDocument();
    expect(within(rows).getByRole("link", { name: /Access history/ })).toHaveTextContent(
      "Last viewed 29 Sep 2026",
    );
    expect(within(rows).getByRole("link", { name: /Revoked permissions/ })).toHaveTextContent(
      "1 revoked",
    );
  });
});

describe("Your shares", () => {
  it("says nothing is shared yet", async () => {
    renderWithRouter(<YourSharesPage />);
    expect(await screen.findByText("No shared records yet")).toBeInTheDocument();
  });

  it("filters shares by status and says which wait to be accepted", async () => {
    serve({
      shares: [
        share("running", { staff_info: doe, facility_info: garki }),
        share("waiting", { staff_info: bello, accepted_at: null, starts_at: daysFromNow(-1) }),
        share("ended", { status: "expired", ends_at: daysFromNow(-5) }),
        share("stopped", {
          staff_info: doctor("doc-obi", "Emeka", "Obi"),
          status: "stopped",
          stopped_at: daysFromNow(-60),
        }),
      ],
    });
    const { user } = renderWithRouter(<YourSharesPage />);
    const list = await screen.findByRole("list", { name: "Your shares" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(4);
    const john = within(list).getByRole("link", { name: /Dr. John Doe/ });
    expect(john).toHaveAttribute("href", "/patient/sharing/shares/running");
    expect(john).toHaveTextContent("View only");
    expect(within(list).getByRole("link", { name: /Dr. Kemi Bello/ })).toHaveTextContent(
      "Not yet accepted",
    );

    await user.click(screen.getByRole("button", { name: "Stopped (1)" }));
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);
    expect(within(list).getByRole("link", { name: /Dr. Emeka Obi/ })).toHaveTextContent("Stopped");
    await user.click(screen.getByRole("button", { name: "Expired (1)" }));
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);
  });
});

describe("Share details", () => {
  it("changes only what changed, and never to a length that's already over", async () => {
    serve({
      shares: [
        share("running", {
          staff_info: doe,
          facility_info: garki,
          kinds: ["lab_results", "medications"],
          starts_at: daysFromNow(-40),
          ends_at: daysFromNow(20),
        }),
      ],
    });
    const { user } = renderWithRouter(<ShareDetails shareId="running" />);
    expect(await screen.findByText("Shared with Dr. John Doe")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Edit access" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit access" });
    expect(await within(dialog).findByRole("switch", { name: /Lab results/ })).toBeChecked();
    expect(within(dialog).queryByRole("switch", { name: /Allergies/ })).not.toBeInTheDocument();
    expect(within(dialog).getByText("View only")).toBeInTheDocument();
    // Shared 40 days ago: 30 days would already be over.
    expect(within(dialog).getByRole("radio", { name: "30 days" })).toBeDisabled();
    expect(within(dialog).getByRole("radio", { name: "60 days" })).toBeChecked();
    expect(within(dialog).getByRole("button", { name: "Save changes" })).toBeDisabled();

    await user.click(within(dialog).getByRole("radio", { name: "90 days" }));
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    const done = await screen.findByRole("dialog", { name: "Access updated!" });
    expect(done).not.toHaveTextContent(/notif/i);
    expect(sent.changed).toEqual([{ id: "running", duration_days: 90 }]);
  });

  it("stops a running share and says so", async () => {
    serve({ shares: [share("running", { staff_info: doe })] });
    const { user } = renderWithRouter(<ShareDetails shareId="running" />);
    await user.click(await screen.findByRole("button", { name: "Stop sharing" }));
    const confirm = await screen.findByRole("dialog", { name: "Stop sharing?" });
    await user.click(within(confirm).getByRole("button", { name: "Stop sharing" }));
    expect(await screen.findByRole("dialog", { name: "Sharing stopped" })).toBeInTheDocument();
    expect(sent.stopped).toEqual(["running"]);
  });

  it("shows an expired share read-only, and shares it again filled in", async () => {
    serve({
      shares: [
        share("expired", {
          staff_info: okafor,
          kinds: ["lab_results", "medications"],
          status: "expired",
          starts_at: "2026-06-01T10:20:00",
          ends_at: "2026-06-30T10:00:00",
        }),
      ],
    });
    const { user } = renderWithRouter(<ShareDetails shareId="expired" />);
    expect(await screen.findByText("What they could see")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Stop sharing" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit access" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Share again" }));
    const dialog = await screen.findByRole("dialog", { name: "Share my record" });
    expect(await within(dialog).findByRole("radio", { name: /Dr. Adaeze Okafor/ })).toBeChecked();
    expect(within(dialog).getByRole("checkbox", { name: "Lab results" })).toBeChecked();
  });

  it("says when the staff member hasn't entered the code yet", async () => {
    serve({ shares: [share("waiting", { accepted_at: null, starts_at: daysFromNow(-1) })] });
    renderWithRouter(<ShareDetails shareId="waiting" />);
    expect(await screen.findByText(/the access code works until/)).toBeInTheDocument();
  });
});

describe("Revoked permissions", () => {
  it("lists revoked facilities", async () => {
    pending.revoked = [revoked];
    renderWithRouter(<RevokedPermissionsPage />);
    const list = await screen.findByRole("list", { name: "Revoked permissions" });
    await waitFor(() =>
      expect(within(list).getAllByRole("listitem")[0]).toHaveTextContent("St. Nicholas Hospital"),
    );
  });
});

function facility(
  id: string,
  name: string,
  area: string | null,
  fields: Partial<FacilityAccess>,
): FacilityAccess {
  return {
    id,
    name,
    area,
    photoUrl: null,
    treatingSince: null,
    lastVisitAt: null,
    hasAccess: false,
    ...fields,
  };
}

const revoked: RevokedFacility = {
  id: "st-nicholas",
  name: "St. Nicholas Hospital",
  photoUrl: null,
  revokedAt: "2026-08-14T10:00:00Z",
};
