import { screen, within } from "@testing-library/react";
import { useQuery } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { auditLogListQuery } from "@/features/audit-logs/api/queries";
import { AuditLogs } from "@/features/audit-logs/components/audit-logs";
import { renderWithProviders } from "@/test/render";

/** The records of the lab downloads `filters` narrows the log to (the page has no controls yet). */
function FilteredRecords(props: { filters: Parameters<typeof auditLogListQuery>[2] }) {
  const { data } = useQuery(auditLogListQuery("laboratory", 1, props.filters));
  return data ? <p>{data.items.map(({ record }) => record).join(", ") || "None"}</p> : null;
}

describe("AuditLogs", () => {
  it("lists lab result downloads and opens one's record", async () => {
    const { user } = renderWithProviders(<AuditLogs description="Downloads." />);
    const table = await screen.findByRole("table");
    const row = (await within(table).findByText("Fasting Blood Glucose")).closest("tr")!;
    expect(within(row).getByText("Tola Bello")).toBeInTheDocument();
    expect(within(row).getByText("Lab Scientist")).toBeInTheDocument();

    await user.click(within(row).getByRole("button", { name: /View/ }));
    const dialog = await screen.findByRole("dialog", { name: "Download details" });
    expect(within(dialog).getByText("Test Result Downloaded")).toBeInTheDocument();
    expect(within(dialog).getByText("5.2 mmol/L")).toBeInTheDocument();
    expect(within(dialog).getByText("Within normal limits.")).toBeInTheDocument();
  });

  it("switches to scan report downloads", async () => {
    const { user } = renderWithProviders(<AuditLogs description="Downloads." />);
    await screen.findByText("Fasting Blood Glucose", { selector: "td" });
    await user.click(screen.getByRole("tab", { name: /Radiology/ }));
    const table = screen.getByRole("table");
    expect(await within(table).findByText("Chest pain, rule out pneumonia")).toBeInTheDocument();
    expect(within(table).getByText("Emeka Obi")).toBeInTheDocument();
  });

  it("narrows the log by search, staff member and day", async () => {
    const { unmount } = renderWithProviders(<FilteredRecords filters={{ search: "amina" }} />);
    // A patient's name, then a HIN with the staff member who downloaded, then days with none.
    expect(await screen.findByText("Haemoglobin, HIV Screening")).toBeInTheDocument();
    unmount();

    renderWithProviders(
      <FilteredRecords filters={{ search: "2078622761625", staff: "staff-5" }} />,
    );
    expect(await screen.findByText("Fasting Blood Glucose")).toBeInTheDocument();

    renderWithProviders(
      <FilteredRecords filters={{ startDate: "2000-01-01", endDate: "2000-01-02" }} />,
    );
    expect(await screen.findByText("None")).toBeInTheDocument();
  });
});
