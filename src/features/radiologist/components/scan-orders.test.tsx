import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ScanOrders } from "@/features/radiologist/components/scan-orders";
import { periodDates } from "@/lib/period";
import { renderWithRouter } from "@/test/render";

// The mock's orders all fall in the last week, which "This Week" (from Monday) may cut short, so
// the period's days are pinned here: from 2000 on, unless a test narrows them.
vi.mock(import("@/lib/period"), async (importOriginal) => ({
  ...(await importOriginal()),
  periodDates: vi.fn(() => ({ start_date: "2000-01-01", end_date: "2999-12-31" })),
}));

async function tableRows() {
  const table = await screen.findByRole("table");
  return within(table).getAllByRole("row").slice(1);
}

describe("ScanOrders", () => {
  afterEach(() =>
    vi
      .mocked(periodDates)
      .mockClear()
      .mockReturnValue({ start_date: "2000-01-01", end_date: "2999-12-31" }),
  );

  it("shows this week's pending tests seven to a page", async () => {
    renderWithRouter(<ScanOrders period="week" onPeriodChange={() => {}} />);

    expect(await screen.findByRole("heading", { name: "Scan Orders" })).toBeInTheDocument();
    expect(await screen.findByRole("tab", { name: /Pending Test\s*20/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /In-Progress Test\s*4/ })).toBeInTheDocument();
    expect(await tableRows()).toHaveLength(7);
    expect(screen.getByText("Showing 1 to 7 of 20 entries")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Page 3" })).toBeInTheDocument();
    expect(periodDates).toHaveBeenCalledWith("week");
  });

  // TODO(api): the items don't say whether a scan was booked or a doctor asked for it ("Appt" or
  // "Doctor req"), so that isn't tested until the API has it.
  it("lists the scans under way", async () => {
    const { user } = renderWithRouter(<ScanOrders period="week" onPeriodChange={() => {}} />);

    await user.click(await screen.findByRole("tab", { name: /In-Progress Test/ }));
    await screen.findByText("Showing 1 to 4 of 4 entries");
    const rows = await tableRows();
    expect(within(rows[0]!).getByText("In progress")).toBeInTheDocument();
  });

  it("keeps the list and the tabs' counts to the period's days", async () => {
    vi.mocked(periodDates).mockReturnValue({ start_date: "2000-01-01", end_date: "2000-01-31" });
    renderWithRouter(<ScanOrders period="month" onPeriodChange={() => {}} />);

    expect((await screen.findAllByText("No pending orders.")).length).toBeGreaterThan(0);
    expect(await screen.findByRole("tab", { name: /Pending Test\s*0/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Completed Scan\s*0/ })).toBeInTheDocument();
  });

  it("sorts on the server, oldest first when asked", async () => {
    const { user } = renderWithRouter(<ScanOrders period="week" onPeriodChange={() => {}} />);
    await screen.findByText("Showing 1 to 7 of 20 entries");
    const newest = within((await tableRows())[0]!).getAllByRole("cell")[0]!.textContent;

    await user.click(screen.getByRole("button", { name: /Requested on, latest first/ }));
    await screen.findByRole("button", { name: /Requested on, oldest first/ });
    // The oldest pending order (Chidi Okafor's) is on the first page now.
    expect(await screen.findByRole("row", { name: /Chidi Okafor/ })).toBeInTheDocument();
    expect(within((await tableRows())[0]!).getAllByRole("cell")[0]!.textContent).not.toBe(newest);
  });
});
