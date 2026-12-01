import { useMutation } from "@tanstack/react-query";
import { screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "@/env";
import type * as Pending from "@/features/patient/api/pending-sharing";
import type {
  AccessEvent,
  FacilityAccess,
  RevokedFacility,
  Share,
  ShareChange,
  ShareDetails as Details,
  ShareRequest,
  SharingPerson,
} from "@/features/patient/api/pending-sharing";
import { RevokedPermissionsPage } from "@/features/patient/components/revoked-permissions-page";
import { ShareDetails } from "@/features/patient/components/share-details";
import { SharingPage } from "@/features/patient/components/sharing-page";
import { YourSharesPage } from "@/features/patient/components/your-shares-page";
import type { SharingTab } from "@/features/patient/lib/sharing";
import { server } from "@/mocks/node";
import { useAuthStore } from "@/stores/auth-store";
import { pickOption, renderWithRouter } from "@/test/render";

// Sharing is TODO(api) and empty off the mock dev server, so the demo data is handed to the
// pending queries here. Starting, verifying, changing and stopping a share are faked (code
// 123456); switching a facility's access isn't, so it fails as it would on staging. Proxies are
// the real API (the MSW family mock), overridden where a test needs an ended one.
const pending = vi.hoisted(() => ({
  shares: [] as unknown[],
  history: [] as unknown[],
  facilities: [] as unknown[],
  revoked: [] as unknown[],
  people: [] as unknown[],
  started: [] as unknown[],
  stopped: [] as string[],
  updated: [] as unknown[],
}));

vi.mock("@/features/patient/api/pending-sharing", async (importOriginal) => {
  const actual = await importOriginal<typeof Pending>();
  const fake =
    <T,>(data: () => unknown) =>
    () =>
      Promise.resolve(data() as T);
  return {
    ...actual,
    sharesQuery: () => ({ ...actual.sharesQuery(), queryFn: fake<Share[]>(() => pending.shares) }),
    accessHistoryQuery: () => ({
      ...actual.accessHistoryQuery(),
      queryFn: fake<AccessEvent[]>(() => pending.history),
    }),
    facilityAccessQuery: () => ({
      ...actual.facilityAccessQuery(),
      queryFn: fake<FacilityAccess[]>(() => pending.facilities),
    }),
    revokedFacilitiesQuery: () => ({
      ...actual.revokedFacilitiesQuery(),
      queryFn: fake<RevokedFacility[]>(() => pending.revoked),
    }),
    shareDetailsQuery: (id: string) => ({
      ...actual.shareDetailsQuery(id),
      queryFn: fake<Details | null>(() => {
        const found = (pending.shares as Share[]).find((each) => each.id === id);
        return found ? { ...found, sharedBy: null, lastViewedAt: "2026-09-29T08:40:00" } : null;
      }),
    }),
    partCountsQuery: () => ({
      ...actual.partCountsQuery(),
      queryFn: () => Promise.resolve([{ part: "lab_results" as const, count: 12 }]),
    }),
    useStopShare: () =>
      useMutation({
        mutationFn: (id: string) => {
          pending.stopped.push(id);
          return Promise.resolve();
        },
      }),
    useUpdateShare: () =>
      useMutation({
        mutationFn: (change: ShareChange) => {
          pending.updated.push(change);
          return Promise.resolve();
        },
      }),
    sharingPeopleQuery: () => ({
      ...actual.sharingPeopleQuery(),
      queryFn: fake<SharingPerson[]>(() => pending.people),
    }),
    useStartShare: () =>
      useMutation({
        mutationFn: (share: ShareRequest) => {
          pending.started.push(share);
          return Promise.resolve({ requestId: "req-1", sentTo: "+234 ••• ••• 4821" });
        },
      }),
    useVerifyShare: () =>
      useMutation({
        mutationFn: ({ code }: { requestId: string; code: string }) =>
          code === "123456"
            ? Promise.resolve({
                share: share("new", {
                  recipient: {
                    id: "doc-doe",
                    name: "Dr. John Doe",
                    role: "Cardiologist",
                    photoUrl: null,
                  },
                  expiresAt: "2026-10-29T10:00:00",
                }),
                accessCode: "7K492Q",
                link: "https://docuhealth.app/shared/7K492Q",
              })
            : Promise.reject(new Error("That code isn’t right")),
      }),
  };
});

const daysFromNow = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString();
};

function share(id: string, fields: Partial<Share>): Share {
  return {
    id,
    recipient: {
      id: null,
      name: "Dr. Adaeze Okafor",
      role: "Consultant Physician",
      photoUrl: null,
    },
    facility: { name: "ABC Hospital", area: "Ikeja" },
    items: ["health_summary", "medications"],
    access: "view",
    createdAt: daysFromNow(-10),
    expiresAt: daysFromNow(30),
    stoppedAt: null,
    ...fields,
  };
}

const demoShares = [
  share("share-1", {}),
  share("share-2", {
    recipient: { id: null, name: "Dr. Kemi Bello", role: null, photoUrl: null },
    facility: { name: "Reddington Hospital", area: null },
    items: ["lab_results", "allergies"],
    expiresAt: daysFromNow(2),
  }),
];

const demoPeople: SharingPerson[] = [
  {
    id: "doc-doe",
    name: "Dr. John Doe",
    role: "Cardiologist",
    facility: "ABC Hospital",
    facilityArea: "Ikeja",
  },
  {
    id: "doc-okafor",
    name: "Dr. Adaeze Okafor",
    role: "Consultant Physician",
    facility: "ABC Hospital",
    facilityArea: "Ikeja",
  },
  {
    id: "doc-bisi",
    name: "Dr. Bisi Adeyemi",
    role: "Consultant Physician",
    facility: "LUTH",
    facilityArea: "Idi-Araba",
  },
];

function renderPage(tab: SharingTab = "share") {
  return renderWithRouter(<SharingPage tab={tab} onTab={() => {}} />);
}

beforeEach(() => {
  pending.shares = [];
  pending.history = [];
  pending.facilities = [];
  pending.revoked = [];
  pending.people = [];
  pending.started = [];
  pending.stopped = [];
  pending.updated = [];
  useAuthStore.getState().setSession({
    accountType: "patient",
    actingAs: [{ as: "self" }],
    user: {
      id: "me",
      name: "Chinonso Okafor",
      email: "c@example.com",
      role: "patient",
      hin: "1234567890123",
    },
  });
});

describe("Sharing & privacy", () => {
  it("explains sharing and says nothing is shared yet", async () => {
    renderPage();
    expect(await screen.findByText("You’re not sharing your record")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Share your record securely" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Share my record" })).toBeInTheDocument();
    const how = screen.getByRole("region", { name: "How it works" });
    expect(how).toHaveTextContent("Choose who and what");
    expect(how).toHaveTextContent("Verify it’s you");
    expect(how).toHaveTextContent("Give them the code");
    expect(screen.getByRole("tab", { name: "Share my record" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("lists active shares and asks before stopping one", async () => {
    pending.shares = [
      ...demoShares,
      share("share-3", {
        recipient: { id: null, name: "Dr. Tunde Balogun", role: null, photoUrl: null },
        stoppedAt: daysFromNow(-3),
      }),
    ];
    const { user } = renderPage();
    const okafor = await screen.findByRole("row", { name: "Dr. Adaeze Okafor" });
    expect(okafor).toHaveTextContent("ABC Hospital, Ikeja");
    expect(okafor).toHaveTextContent("Health summary, Medications");
    expect(okafor).toHaveTextContent("Active");
    const bello = screen.getByRole("row", { name: "Dr. Kemi Bello" });
    expect(bello).toHaveTextContent("Lab results, Allergies");
    expect(bello).toHaveTextContent("Expires soon");
    expect(screen.queryByRole("row", { name: "Dr. Tunde Balogun" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "View all" }));
    expect(screen.getByRole("row", { name: "Dr. Tunde Balogun" })).toHaveTextContent("Ended");

    await user.click(
      within(bello).getByRole("button", { name: "Stop sharing with Dr. Kemi Bello" }),
    );
    const confirm = await screen.findByRole("dialog", { name: "Stop sharing?" });
    expect(confirm).toHaveTextContent(
      "Dr. Kemi Bello will no longer see your lab results, allergies.",
    );
    await user.click(within(confirm).getByRole("button", { name: "Stop sharing" }));
    expect(
      await screen.findByText("You’ve stopped sharing with Dr. Kemi Bello."),
    ).toBeInTheDocument();
    expect(pending.stopped).toEqual(["share-2"]);
  });

  it("shares a record: who and what, the code, then the access code", async () => {
    pending.people = demoPeople;
    const { user } = renderPage();
    await user.click(await screen.findByRole("button", { name: "Share my record" }));
    const dialog = await screen.findByRole("dialog", { name: "Share my record" });

    await user.click(within(dialog).getByRole("button", { name: "Share record" }));
    expect(await within(dialog).findByText("Choose a facility")).toBeInTheDocument();
    expect(within(dialog).getByText("Choose at least one part of your record")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("combobox", { name: /What facility/ }));
    await pickOption("ABC Hospital");
    await user.type(within(dialog).getByRole("searchbox", { name: "Search people" }), "cardio");
    expect(within(dialog).queryByRole("radio", { name: /Adaeze Okafor/ })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("radio", { name: /Dr. John Doe/ }));
    await user.click(within(dialog).getByRole("checkbox", { name: "Lab results" }));
    await user.click(within(dialog).getByRole("checkbox", { name: "Allergies" }));
    await user.click(within(dialog).getByRole("combobox", { name: /How long/ }));
    await pickOption("7 days");
    await user.click(within(dialog).getByRole("button", { name: "Share record" }));

    const verify = await screen.findByRole("dialog", { name: "Verify account" });
    expect(pending.started).toEqual([
      {
        facility: "ABC Hospital",
        personId: "doc-doe",
        items: ["allergies", "lab_results"],
        duration: "7d",
        reason: null,
      },
    ]);
    expect(verify).toHaveTextContent("Enter the code sent by SMS to +234 ••• ••• 4821");
    expect(within(verify).getByRole("button", { name: /Send again in 1:00/ })).toBeDisabled();

    const code = within(verify).getByRole("textbox", { name: "Verification code" });
    await user.type(code, "111111");
    await user.click(within(verify).getByRole("button", { name: "Verify" }));
    expect(await within(verify).findByText("That code isn’t right")).toBeInTheDocument();

    await user.clear(code);
    await user.type(code, "123456");
    await user.click(within(verify).getByRole("button", { name: "Verify" }));
    const done = await screen.findByRole("dialog", { name: "Record is ready to share" });
    expect(done).toHaveTextContent(
      "Give Dr. John Doe this code or send the secure link. Access expires on 29 October 2026.",
    );
    expect(within(done).getByRole("region", { name: "Access code" })).toHaveTextContent(
      "7K4 - 92Q",
    );
    expect(within(done).getByRole("button", { name: "Copy link" })).toBeInTheDocument();

    await user.click(within(done).getByRole("button", { name: "Stop sharing" }));
    expect(await screen.findByRole("dialog", { name: "Stop sharing?" })).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Record is ready to share" }),
      ).not.toBeInTheDocument(),
    );
  });

  it("shows that no one has opened the record, for all facilities or one", async () => {
    const { user } = renderPage("history");
    expect(await screen.findByText("No one has opened your record yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Report it/ })).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "ABC Hospital" }));
    expect(await screen.findByText("No access from ABC Hospital")).toBeInTheDocument();
  });

  it("lists who opened the record newest first, under the running share", async () => {
    pending.shares = [
      share("share-1", {
        recipient: { id: "doc-doe", name: "Dr. John Doe", role: null, photoUrl: null },
        expiresAt: daysFromNow(20),
      }),
    ];
    pending.history = [
      event("1", { at: daysFromNow(-2) }),
      event("2", {
        viewer: { name: "Chinonso Okafor", role: null },
        place: "Shared with Dr. John Doe",
        action: "shared",
        byPatient: true,
        at: daysFromNow(-1),
      }),
      event("3", {
        viewer: { name: "Pharmacist on duty", role: null },
        facility: "ABC Hospital",
        place: "Pharmacy · ABC Hospital",
        action: "dispensing",
        at: daysFromNow(-3),
      }),
    ];
    const { user } = renderPage("history");
    const list = await screen.findByRole("list", { name: "Who opened your record" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("You");
    expect(rows[0]).toHaveTextContent("Shared with Dr. John Doe");
    expect(rows[0]).toHaveTextContent("Shared");
    expect(rows[1]).toHaveTextContent("Dr. John Doe");
    expect(rows[1]).toHaveTextContent("Viewed");
    expect(rows[2]).toHaveTextContent("Dispensing");
    expect(screen.getByText("1 active share")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Manage active share" })).toHaveAttribute(
      "href",
      "/patient/sharing/shares/share-1?from=access",
    );

    await user.click(screen.getByRole("button", { name: "ABC Hospital" }));
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);
  });

  it("shows the facilities with access and where to manage sharing", async () => {
    pending.facilities = [
      facility("abc", "ABC Hospital", "Ikeja", { treatingSince: "2019-03-12", hasAccess: true }),
      facility("luth", "LUTH", "Idi-Araba", { lastVisitAt: "2026-06-10T10:00:00" }),
    ];
    pending.shares = [share("share-1", {}), share("share-2", { stoppedAt: daysFromNow(-3) })];
    pending.history = [event("1", { at: "2026-09-29T08:40:00" })];
    pending.revoked = [revoked];
    const { user } = renderPage("privacy");

    const abc = await screen.findByRole("switch", { name: "ABC Hospital, Ikeja" });
    expect(abc).toBeChecked();
    expect(screen.getByText("Treating facility · since 2019")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "LUTH, Idi-Araba" })).not.toBeChecked();
    expect(screen.getByText("Last visit Jun 2026")).toBeInTheDocument();

    const rows = screen.getByRole("list", { name: "Sharing and permissions" });
    expect(await within(rows).findByText("1 active · 1 expired")).toBeInTheDocument();
    expect(within(rows).getByRole("link", { name: /Your shares/ })).toHaveAttribute(
      "href",
      "/patient/sharing/shares",
    );
    expect(within(rows).getByRole("link", { name: /Proxy access/ })).toHaveAttribute(
      "href",
      "/patient/family",
    );
    expect(await within(rows).findByText("No one can act for you")).toBeInTheDocument();
    expect(within(rows).getByRole("link", { name: /Access history/ })).toHaveTextContent(
      "Last viewed 29 Sep 2026",
    );
    expect(within(rows).getByRole("link", { name: /Revoked permissions/ })).toHaveTextContent(
      "1 revoked",
    );

    await user.click(abc);
    const confirm = await screen.findByRole("dialog", { name: "Turn off access?" });
    expect(confirm).toHaveTextContent("ABC Hospital, Ikeja won’t be able to see your record");
    await user.click(within(confirm).getByRole("button", { name: "Turn off access" }));
    expect(
      await screen.findByText(/Revoking a facility’s access isn’t available yet/),
    ).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "ABC Hospital, Ikeja" })).toBeChecked();
  });
});

describe("Your shares", () => {
  it("says nothing is shared yet", async () => {
    renderWithRouter(<YourSharesPage />);
    expect(await screen.findByText("No shared records yet")).toBeInTheDocument();
  });

  it("filters shares by chip and opens each", async () => {
    pending.shares = [
      share("running", {
        recipient: { id: "doc-doe", name: "Dr. John Doe", role: null, photoUrl: null },
        facility: { name: "Garki Hospital", area: "Abuja" },
      }),
      share("ended", { expiresAt: daysFromNow(-5) }),
      share("stopped", {
        recipient: { id: null, name: "Dr. Emeka Obi", role: null, photoUrl: null },
        stoppedAt: daysFromNow(-60),
      }),
    ];
    const { user } = renderWithRouter(<YourSharesPage />);
    const list = await screen.findByRole("list", { name: "Your shares" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(3);
    const doe = within(list).getByRole("link", { name: /Dr. John Doe/ });
    expect(doe).toHaveAttribute("href", "/patient/sharing/shares/running");
    expect(doe).toHaveTextContent("Garki Hospital, Abuja");
    expect(doe).toHaveTextContent("View only");
    expect(doe).toHaveTextContent("Active");
    expect(within(list).getByRole("link", { name: /Dr. Emeka Obi/ })).toHaveTextContent(
      "Stopped by you",
    );

    expect(screen.getByRole("button", { name: "Active (1)" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Expired (2)" }));
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(within(list).queryByText("Dr. John Doe")).not.toBeInTheDocument();
  });
});

describe("Share details", () => {
  it("changes a running share's access", async () => {
    pending.shares = [
      share("running", {
        recipient: { id: "doc-doe", name: "Dr. John Doe", role: null, photoUrl: null },
        facility: { name: "Garki Hospital", area: "Abuja" },
        items: ["lab_results", "medications"],
      }),
    ];
    const { user } = renderWithRouter(<ShareDetails shareId="running" />);
    expect(await screen.findByText("Shared with Dr. John Doe")).toBeInTheDocument();
    expect(screen.getByText("What they can see")).toBeInTheDocument();
    expect(screen.getByText("Lab results, medications")).toBeInTheDocument();
    expect(screen.getByText("Expires")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Edit access" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit access" });
    expect(within(dialog).getByRole("switch", { name: /Lab results/ })).toBeChecked();
    expect(within(dialog).getByText("12 results")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("switch", { name: /Allergies/ }));
    await user.click(within(dialog).getByRole("radio", { name: "View and download" }));
    await user.click(within(dialog).getByRole("radio", { name: "90 days" }));
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(await screen.findByRole("dialog", { name: "Access updated!" })).toBeInTheDocument();
    expect(pending.updated).toEqual([
      {
        id: "running",
        items: ["allergies", "lab_results", "medications"],
        access: "download",
        duration: "90d",
      },
    ]);
  });

  it("stops a running share and says so", async () => {
    pending.shares = [
      share("running", {
        recipient: { id: "doc-doe", name: "Dr. John Doe", role: null, photoUrl: null },
      }),
    ];
    const { user } = renderWithRouter(<ShareDetails shareId="running" />);
    await user.click(await screen.findByRole("button", { name: "Stop sharing" }));
    const confirm = await screen.findByRole("dialog", { name: "Stop sharing?" });
    await user.click(within(confirm).getByRole("button", { name: "Stop sharing" }));
    const done = await screen.findByRole("dialog", { name: "Sharing stopped" });
    expect(done).toHaveTextContent(
      "Dr. John Doe can no longer see your record. You’ll find this share under Expired in your shares.",
    );
    expect(within(done).getByRole("button", { name: "View my shares" })).toBeInTheDocument();
    expect(pending.stopped).toEqual(["running"]);
    await user.click(within(done).getByRole("button", { name: "Done" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Sharing stopped" })).not.toBeInTheDocument(),
    );
  });

  it("shares an expired share again, filled in", async () => {
    pending.people = demoPeople;
    pending.shares = [
      share("expired", {
        recipient: { id: "doc-bisi", name: "Dr. Bisi Adeyemi", role: null, photoUrl: null },
        facility: { name: "LUTH", area: "Idi-Araba" },
        items: ["lab_results", "medications"],
        createdAt: "2026-06-01T10:20:00",
        expiresAt: "2026-06-30T10:00:00",
      }),
    ];
    const { user } = renderWithRouter(<ShareDetails shareId="expired" />);
    expect(await screen.findByText("LUTH, Idi-Araba · 1 Jun - 30 Jun 2026")).toBeInTheDocument();
    expect(screen.getByText("What they could see")).toBeInTheDocument();
    expect(screen.getByText("Expired")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Stop sharing" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Share again" }));
    const dialog = await screen.findByRole("dialog", { name: "Share my record" });
    expect(within(dialog).getByRole("combobox", { name: /What facility/ })).toHaveTextContent(
      "LUTH",
    );
    expect(await within(dialog).findByRole("radio", { name: /Dr. Bisi Adeyemi/ })).toBeChecked();
    expect(within(dialog).getByRole("checkbox", { name: "Lab results" })).toBeChecked();
    expect(within(dialog).getByRole("checkbox", { name: "Current medications" })).toBeChecked();
    expect(within(dialog).getByRole("checkbox", { name: "Allergies" })).not.toBeChecked();
  });
});

describe("Revoked permissions", () => {
  it("says nothing is revoked", async () => {
    renderWithRouter(<RevokedPermissionsPage />);
    expect(await screen.findByText("No permissions to revoke")).toBeInTheDocument();
  });

  it("lists revoked facilities and ended proxies", async () => {
    pending.revoked = [revoked];
    const chidi = {
      hin: "77001122",
      firstname: "Chidi",
      lastname: "Okonkwo",
      gender: "male",
      dob: "1992-01-01",
    };
    const me = { ...chidi, hin: "1234567890123", firstname: "Chinonso", lastname: "Okafor" };
    server.use(
      http.get(`${env.VITE_API_URL}/api/patients/proxies`, () =>
        HttpResponse.json({
          count: 1,
          next: null,
          previous: null,
          results: [
            {
              sqid: "grant-chidi",
              patient_info: me,
              proxy_info: chidi,
              granted_by_info: me,
              relationship: "Brother",
              powers: ["view"],
              duration_days: 90,
              status: "ended",
              created_at: "2026-05-01T10:00:00Z",
              accepted_at: "2026-05-01T10:00:00Z",
              ends_at: "2026-07-02T10:00:00Z",
            },
          ],
        }),
      ),
    );
    renderWithRouter(<RevokedPermissionsPage />);
    const list = await screen.findByRole("list", { name: "Revoked permissions" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("St. Nicholas Hospital");
    expect(rows[0]).toHaveTextContent("Facility access");
    expect(rows[0]).toHaveTextContent("Revoked 14 Aug 2026");
    expect(rows[1]).toHaveTextContent("Chidi Okonkwo");
    expect(rows[1]).toHaveTextContent("Proxy access · Brother");
    expect(rows[1]).toHaveTextContent("Revoked 2 Jul 2026");
    expect(screen.getByText("Revoking stops future access")).toBeInTheDocument();
  });
});

function event(id: string, fields: Partial<AccessEvent>): AccessEvent {
  return {
    id,
    viewer: { name: "Dr. John Doe", role: null },
    facility: "Garki Hospital",
    place: "Garki Hospital, Abuja",
    action: "viewed",
    byPatient: false,
    at: daysFromNow(-1),
    ...fields,
  };
}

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
