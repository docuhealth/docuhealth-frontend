import { screen, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type * as PendingFacilities from "@/features/patient/api/pending-facilities";
import type { FacilityDetail } from "@/features/patient/api/pending-facilities";
import { FacilityDetails } from "@/features/patient/components/facility-details";
import { FacilityListPage } from "@/features/patient/components/facility-list-page";
import { FacilityRecordsPage } from "@/features/patient/components/facility-records-page";
import { env } from "@/env";
import { server } from "@/mocks/node";
import { useAuthStore } from "@/stores/auth-store";
import { renderWithRouter } from "@/test/render";

// The demo patient's visits, bookings and check-ins (src/mocks/patient.ts) are on the mock API:
// ABC Hospital is "hosp-abc" (a booking gives its sqid), LUTH "luth" (no booking: a slug). Where
// a bookable hospital is comes from the public hospitals list; a facility's hours and documents
// are TODO(api) records, empty off the mock dev server, so they're handed to the pending query.
const pending = vi.hoisted(() => ({ details: [] as unknown[] }));

vi.mock("@/features/patient/api/pending-facilities", async (importOriginal) => {
  const actual = await importOriginal<typeof PendingFacilities>();
  return {
    ...actual,
    facilityDetailsQuery: () => ({
      ...actual.facilityDetailsQuery(),
      queryFn: () => Promise.resolve(pending.details as FacilityDetail[]),
    }),
  };
});

const abc: FacilityDetail = {
  name: "ABC Hospital",
  address: "14 Allen Avenue, Ikeja, Lagos",
  phone: "+234 803 555 0142",
  hours: "Mon – Sat · 8:00am – 6:00pm",
  hoursNote: "Outpatient hours · Emergency open 24/7",
  documents: [
    {
      id: "referral",
      title: "Referral letter",
      kind: "Referral",
      at: "2025-02-10T10:00:00Z",
      by: "Dr. Adaeze Okafor",
    },
  ],
};

const empty = () => HttpResponse.json({ count: 0, next: null, previous: null, results: [] });

beforeEach(() => {
  pending.details = [];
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

describe("Healthcare facilities list", () => {
  it("opens each facility's page", async () => {
    renderWithRouter(<FacilityListPage />);
    const list = await screen.findByRole("list", { name: "Healthcare facilities" });
    expect(within(list).getByRole("link", { name: /ABC Hospital/ })).toHaveAttribute(
      "href",
      "/patient/health/facilities/hosp-abc",
    );
    expect(within(list).getByRole("link", { name: /LUTH/ })).toHaveAttribute(
      "href",
      "/patient/health/facilities/hosp-luth",
    );
  });

  it("shows the HIN to give a facility when there are none", async () => {
    server.use(
      http.get(`${env.VITE_API_URL}/api/records/summaries`, empty),
      http.get(`${env.VITE_API_URL}/api/hospital-ops/appointments/mine`, empty),
      http.get(`${env.VITE_API_URL}/api/patients/visits`, empty),
      http.get(`${env.VITE_API_URL}/api/records/facilities/mine`, empty),
    );
    renderWithRouter(<FacilityListPage />);
    expect(await screen.findByText("No facilities yet")).toBeInTheDocument();
    const hin = screen.getByRole("region", { name: "Your health ID (HIN)" });
    expect(await within(hin).findByRole("button", { name: "Copy" })).toBeInTheDocument();
  });
});

describe("A facility's page", () => {
  it("shows its records by kind, the doctors seen there and how to reach it", async () => {
    // The address and phone are the bookable hospital's (the public list), not the pending ones.
    pending.details = [{ ...abc, address: null, phone: null }];
    const { user } = renderWithRouter(<FacilityDetails facilityId="hosp-abc" />);
    const records = await screen.findByRole("list", { name: "Your records here" });
    const labs = within(records).getByRole("link", { name: /Lab Results/ });
    expect(labs).toHaveAttribute("href", "/patient/health/facilities/hosp-abc/lab-results");
    // Full Blood Count and Lipid Profile, from the visit five days ago.
    expect(within(labs).getByText("2")).toBeInTheDocument();
    expect(within(records).getByRole("link", { name: /Notes & Reports/ })).toHaveAttribute(
      "href",
      "/patient/health/facilities/hosp-abc/notes",
    );
    expect(screen.getByText(/Linked since/)).toBeInTheDocument();

    const doctors = screen.getByRole("list", { name: "Doctors you’ve seen" });
    expect(within(doctors).getByText("Dr. Adaeze Okafor")).toBeInTheDocument();
    const contact = screen.getByRole("list", { name: "Contact & hours" });
    expect(within(contact).getByText("14 Allen Avenue, Ikeja, Lagos")).toBeInTheDocument();
    expect(within(contact).getByRole("link", { name: /\+234 803 555 0142/ })).toHaveAttribute(
      "href",
      "tel:+2348035550142",
    );

    await user.click(screen.getByRole("button", { name: "Book an appointment" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Book appointment")).toBeInTheDocument();
  });

  it("shows dashes for how to reach it when that isn't known", async () => {
    // LUTH's address is in the public hospitals list; it gives no phone, and hours are pending.
    renderWithRouter(<FacilityDetails facilityId="hosp-luth" />);
    const contact = await screen.findByRole("list", { name: "Contact & hours" });
    expect(within(contact).getByText("Ishaga Road, Idi-Araba, Lagos")).toBeInTheDocument();
    expect(within(contact).getAllByText("—")).toHaveLength(2);
  });

  it("says where it is from the bookable hospitals list", async () => {
    renderWithRouter(<FacilityListPage />);
    const list = await screen.findByRole("list", { name: "Healthcare facilities" });
    expect(within(list).getByRole("link", { name: /ABC Hospital/ })).toHaveTextContent(
      "Ikeja, Lagos",
    );
  });

  it("says when there's no such facility", async () => {
    renderWithRouter(<FacilityDetails facilityId="nowhere" />);
    expect(await screen.findByText("Facility not found")).toBeInTheDocument();
  });
});

describe("A facility's records", () => {
  it("lists its lab results, each opening the result, and searches them", async () => {
    const { user } = renderWithRouter(
      <FacilityRecordsPage facilityId="hosp-abc" kind="lab-results" />,
    );
    const fbc = await screen.findByRole("link", { name: /Full Blood Count/ });
    expect(fbc).toHaveAttribute("href", "/patient/health/results/7-full-blood-count");
    expect(screen.getByText(/^2 lab results · Latest /)).toBeInTheDocument();

    await user.type(screen.getByRole("searchbox", { name: "Search lab results" }), "lipid");
    expect(screen.queryByRole("link", { name: /Full Blood Count/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Lipid Profile/ })).toBeInTheDocument();

    await user.clear(screen.getByRole("searchbox", { name: "Search lab results" }));
    await user.type(screen.getByRole("searchbox", { name: "Search lab results" }), "zzz");
    expect(screen.getByText("No matches")).toBeInTheDocument();
  });

  it("lists visit notes and the documents the facility shared", async () => {
    pending.details = [abc];
    renderWithRouter(<FacilityRecordsPage facilityId="hosp-abc" kind="notes" />);
    expect(await screen.findByText("Referral letter")).toBeInTheDocument();
    expect(screen.getByText("Referral · Dr. Adaeze Okafor")).toBeInTheDocument();
    const notes = screen.getAllByRole("link", { name: /Internal Medicine visit note/ });
    expect(notes[0]).toHaveAttribute("href", "/patient/health/visits/7");
  });

  it("links prescriptions to the visit they were written at", async () => {
    renderWithRouter(<FacilityRecordsPage facilityId="hosp-abc" kind="prescriptions" />);
    expect(await screen.findByRole("link", { name: /Amlodipine 10 mg/ })).toHaveAttribute(
      "href",
      "/patient/health/visits/7",
    );
  });

  it("says when a facility holds none of a kind", async () => {
    renderWithRouter(<FacilityRecordsPage facilityId="hosp-rlab" kind="imaging" />);
    expect(await screen.findByText("No scans here yet")).toBeInTheDocument();
  });
});
