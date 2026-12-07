import { screen, waitFor, within } from "@testing-library/react";
import { http } from "msw";
import { describe, expect, it } from "vitest";
import { env } from "@/env";
import { server } from "@/mocks/node";
import { StaffManagement } from "@/features/hospital-admin/components/staff-management";
import { StaffProfile } from "@/features/hospital-admin/components/staff-profile";
import { pickOption, renderWithRouter } from "@/test/render";

/** The table row for `name` (found even while a dialog hides the page from assistive tech). */
async function rowOf(name: string) {
  const table = await screen.findByRole("table", { hidden: true });
  return (await within(table).findByText(name)).closest("tr")!;
}

describe("StaffManagement", () => {
  it("filters the team by status and admin access on the API", async () => {
    const filters: string[] = [];
    server.use(
      http.get(`${env.VITE_API_URL}/api/auth/staff`, ({ request }) => {
        const params = new URL(request.url).searchParams;
        if (params.get("size") !== "1") {
          filters.push(`${params.get("is_active")}/${params.get("is_admin")}`);
        }
        return undefined;
      }),
    );
    const { user } = renderWithRouter(<StaffManagement />);
    const table = await screen.findByRole("table");
    expect(await within(table).findByText("Raphael Jonnas")).toBeInTheDocument();

    await user.click(screen.getByRole("combobox", { name: "Show" }));
    await pickOption("Removed");
    await waitFor(() =>
      expect(within(table).queryByText("Raphael Jonnas")).not.toBeInTheDocument(),
    );
    expect(within(table).getByText("Fola Tola")).toBeInTheDocument();
    expect(filters).toContain("false/null");

    await user.click(screen.getByRole("combobox", { name: "Show" }));
    await pickOption("Admins");
    const admin = (await within(table).findByText("Grace Effiong")).closest("tr")!;
    expect(within(table).queryByText("Fola Tola")).not.toBeInTheDocument();
    expect(within(admin).getByText("Admin")).toBeInTheDocument();
    expect(filters).toContain("null/true");
  });

  it("shows each member's specialization and when they joined", async () => {
    renderWithRouter(<StaffManagement />);
    const row = await rowOf("Sarah Adeyemi");
    expect(within(row).getByText("Doctor · Paediatrics")).toBeInTheDocument();
    // Added 30 + 23 days ago.
    expect(within(row).queryByText("—")).not.toBeInTheDocument();
  });

  it("removes a member, then puts them back with Undo", async () => {
    const { user } = renderWithRouter(<StaffManagement />);
    const row = await rowOf("Sarah Adeyemi");
    await user.click(within(row).getByRole("button", { name: "Actions for Sarah Adeyemi" }));
    await user.click(await screen.findByRole("menuitem", { name: /Remove from team/ }));
    const confirm = await screen.findByRole("dialog", { name: "Remove from team" });
    await user.click(within(confirm).getByRole("button", { name: "Remove" }));

    const done = await screen.findByRole("dialog", { name: "Member removed!" });
    expect(await within(await rowOf("Sarah Adeyemi")).findByText("Removed")).toBeInTheDocument();
    await user.click(within(done).getByRole("button", { name: "Undo" }));
    expect(await screen.findByText("Sarah Adeyemi is back on the team.")).toBeInTheDocument();
    expect(await within(await rowOf("Sarah Adeyemi")).findByText("On team")).toBeInTheDocument();
  });

  it("counts the team's admins", async () => {
    renderWithRouter(<StaffManagement />);
    expect(await screen.findByText(/· 2 admins$/)).toBeInTheDocument();
  });

  it("can't give admin access yet", async () => {
    const { user } = renderWithRouter(<StaffManagement />);
    const row = await rowOf("Heritech Riel");
    await user.click(within(row).getByRole("button", { name: "Actions for Heritech Riel" }));
    await user.click(await screen.findByRole("menuitem", { name: /Make Admin/ }));
    const confirm = await screen.findByRole("dialog", { name: "Make admin" });
    await user.click(within(confirm).getByRole("button", { name: "Grant admin access" }));
    expect(
      await screen.findByText(
        "Giving admin access isn’t available yet. It’s waiting on the backend.",
      ),
    ).toBeInTheDocument();
  });
});

describe("StaffProfile", () => {
  /** The stat card labelled `label`. */
  async function card(label: string) {
    return (await screen.findByText(label)).closest("div")!;
  }

  it("shows the member's activity in the period, and who added them", async () => {
    renderWithRouter(<StaffProfile staffId="staff-2" period="month" onPeriodChange={() => {}} />);
    expect(await screen.findByRole("heading", { name: "Sarah Adeyemi" })).toBeInTheDocument();
    expect(await card("Total patients seen")).toHaveTextContent("36");
    expect(await card("Appointments completed")).toHaveTextContent("24");
    expect(await card("Follow-ups requested")).toHaveTextContent("6");
    // Not sent by the API yet.
    expect(await card("Appointments this month")).toHaveTextContent("Not available yet");

    const info = screen.getByRole("heading", { name: "Staff Information" }).closest("section")!;
    expect(within(info).getByText("Folake Adeyemi")).toBeInTheDocument();
    expect(within(info).getByText("sarah.adeyemi@luth.example.com")).toBeInTheDocument();
    expect(within(info).getByText("Female")).toBeInTheDocument();
    // From the staff list: the member's own endpoint has no phone number.
    expect(within(info).getByText("08031000137")).toBeInTheDocument();
  });

  it("shows the email of a DH admin who added a member", async () => {
    renderWithRouter(<StaffProfile staffId="staff-5" period="week" onPeriodChange={() => {}} />);
    expect(await screen.findByText("support@docuhealth.example.com")).toBeInTheDocument();
  });
});
