import { screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { env } from "@/env";
import { RadiologistDashboard } from "@/features/radiologist/components/radiologist-dashboard";
import { RecentUploadsCard } from "@/features/radiologist/components/recent-uploads-card";
import { periodDates } from "@/lib/period";
import { server } from "@/mocks/node";
import { pickOption, renderWithProviders, renderWithRouter } from "@/test/render";

const api = (path: string) => `${env.VITE_API_URL}${path}`;

/** The value and note of one of the overview's cards. */
async function statCard(label: string) {
  const term = await screen.findByText(label, { selector: "dt" });
  return term.closest("div")!;
}

describe("RadiologistDashboard", () => {
  it("counts the scans ordered in the period, by where they stand now", async () => {
    const counted: URLSearchParams[] = [];
    const tabs: Record<string, number> = { pending: 5, in_progress: 3, completed: 7, rejected: 1 };
    server.use(
      http.get(api("/api/radiology/orders/items"), ({ request }) => {
        const params = new URL(request.url).searchParams;
        if (params.get("size") === "1") counted.push(params);
        return HttpResponse.json({
          count: tabs[params.get("status") ?? ""] ?? 0,
          next: null,
          previous: null,
          results: [],
        });
      }),
    );
    renderWithRouter(<RadiologistDashboard period="week" onPeriodChange={() => {}} />);

    const requests = await statCard("Imaging Requests");
    expect(within(requests).getByText("16")).toBeInTheDocument();
    expect(within(requests).getByText("Requested this week")).toBeInTheDocument();
    const completed = await statCard("Completed Scan");
    expect(within(completed).getByText("7")).toBeInTheDocument();
    expect(within(completed).getByText("Of this week’s requests")).toBeInTheDocument();
    expect(within(await statCard("Scans In Progress")).getByText("3")).toBeInTheDocument();

    // Each tab counted for this week's (Lagos) days.
    const { start_date, end_date } = periodDates("week");
    expect(new Set(counted.map((params) => params.get("status")))).toEqual(
      new Set(["pending", "in_progress", "completed", "rejected"]),
    );
    for (const params of counted) {
      expect(params.get("start_date")).toBe(start_date);
      expect(params.get("end_date")).toBe(end_date);
    }
  });
});

describe("RecentUploadsCard today", () => {
  it("lists the patients scanned in the last 24 hours, with their latest scan", async () => {
    const { user } = renderWithProviders(<RecentUploadsCard />);
    await screen.findByText("Chioma Nwosu");

    await user.click(screen.getByRole("combobox", { name: "Recent uploads period" }));
    await pickOption("Today");

    // Five reports went up in the last day; the second-newest is still with the doctor.
    const table = screen.getByRole("table");
    // The week's six rows stay until today's arrive.
    await waitFor(() => expect(within(table).getAllByRole("row").slice(1)).toHaveLength(5));
    expect(within(table).getByText("Hauwa Garba")).toBeInTheDocument();
    const row = within(table).getByText("Chioma Nwosu").closest("tr")!;
    expect(within(row).getByText("Processing")).toBeInTheDocument();
    expect(within(table).queryByText("Chidinma Okeke")).not.toBeInTheDocument();
  });

  it("shows a recent patient whose scan isn't among the latest completed ones", async () => {
    server.use(
      http.get(api("/api/radiology/patients/recents"), () =>
        HttpResponse.json({
          count: 1,
          next: null,
          previous: null,
          results: [
            {
              hin: "9999999999900",
              firstname: "Ada",
              lastname: "Obi",
              gender: "female",
              dob: "1990-02-01",
              scanned_at: new Date().toISOString(),
            },
          ],
        }),
      ),
    );
    const { user } = renderWithProviders(<RecentUploadsCard />);
    await screen.findByText("Chioma Nwosu");

    await user.click(screen.getByRole("combobox", { name: "Recent uploads period" }));
    await pickOption("Today");

    const row = (await screen.findByText("Ada Obi")).closest("tr")!;
    expect(within(row).getByText("Scan result")).toBeInTheDocument();
    expect(within(row).getByText("—")).toBeInTheDocument();
    expect(screen.queryByText("Chioma Nwosu")).not.toBeInTheDocument();
  });
});
