import { expect, type Page, test } from "@playwright/test";

// The hospital section lives on its own subdomain (src/lib/sections.ts); data comes from the
// mock API (src/mocks/hospital-admin.ts).
const hospital = "http://hospital.localhost:4173";

/** Picks an option from one of our selects. */
async function choose(page: Page, field: string | RegExp, option: string) {
  await page.getByRole("combobox", { name: field }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

test("dashboard shows the hospital's overview, queue and staff", async ({ page }) => {
  await page.goto(`${hospital}/admin`);
  await expect(page).toHaveTitle("Dashboard · DocuHealth");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Kemi");
  await expect(
    page.getByRole("main").getByText("Lagos University Teaching Hospital"),
  ).toBeVisible();

  const overview = page.getByRole("region", { name: "Overview" });
  await expect(overview.getByText("Total Staff")).toBeVisible();
  await expect(overview.getByText("+1 more")).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Nurses" })).toBeVisible();
  await expect(page.getByText("12 people")).toBeVisible();
});

test("queue and staff searches filter their tables", async ({ page }) => {
  await page.goto(`${hospital}/admin`);
  const queued = (name: string) => page.getByRole("cell", { name: `${name} HIN` });
  await expect(queued("Chinonso Okafor")).toBeVisible();

  await page.getByLabel("Search patients").fill("amina");
  await expect(queued("Chinonso Okafor")).toBeHidden();
  await expect(queued("Amina Yusuf")).toBeVisible();
  await page.getByLabel("Search patients").fill("nobody");
  await expect(page.getByText("No patients match “nobody”.")).toBeVisible();

  await page.getByLabel("Search staff").fill("ibrahim");
  await expect(page.getByText("1 person", { exact: true })).toBeVisible();
  await expect(
    page.getByText("ibrahim.sani@luth.example.com").filter({ visible: true }),
  ).toBeVisible();
  await expect(page.getByText("Showing 1 to 1 of 1 entries")).toBeVisible();
});

// Both of the staff card's layouts are in the page (CSS shows the one that fits), so text that
// appears in both is matched with `filter({ visible: true })`.

test("staff table pages through the list", async ({ page }) => {
  await page.goto(`${hospital}/admin`);
  const pagination = page.getByRole("navigation", { name: "Pagination" });
  await expect(pagination.getByText("Showing 1 to 10 of 12 entries")).toBeVisible();
  await expect(pagination.getByRole("button", { name: "Previous page" })).toBeDisabled();
  await expect(page.getByText("Raphael Jonnas").filter({ visible: true })).toBeVisible();

  await pagination.getByRole("button", { name: "Next page" }).click();
  await expect(pagination.getByText("Showing 11 to 12 of 12 entries")).toBeVisible();
  await expect(pagination.getByRole("button", { name: "Page 2" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByText("Raphael Jonnas")).toHaveCount(0);
  await expect(pagination.getByRole("button", { name: "Next page" })).toBeDisabled();

  // A new search starts again from page 1.
  await page.getByLabel("Search staff").fill("a");
  await expect(pagination.getByRole("button", { name: "Page 1" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("the period picker is kept in the URL", async ({ page }) => {
  await page.goto(`${hospital}/admin`);
  await page.getByRole("combobox", { name: "Period" }).click();
  await page.getByRole("option", { name: "This Month" }).click();
  await expect(page).toHaveURL(`${hospital}/admin?period=month`);
  await expect(page.getByRole("combobox", { name: "Period" })).toContainText("This Month");
});

test("sidebar navigates between sections and logs out", async ({ page }) => {
  await page.goto(`${hospital}/admin`);
  await expect(page.getByRole("link", { name: /^Messages/ })).toBeVisible();

  await page.getByRole("link", { name: "Staff Mgt." }).click();
  await expect(page).toHaveURL(`${hospital}/admin/staff`);
  await expect(page.getByRole("heading", { name: "Staff Management" })).toBeVisible();

  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByRole("heading", { name: "Queue Management" })).toBeVisible();

  await page.getByRole("button", { name: "Log-out" }).click();
  await expect(page).toHaveURL(`${hospital}/login`);
});

test("staff actions change who's on the team", async ({ page }) => {
  await page.goto(`${hospital}/admin`);
  const row = page.getByRole("row", { name: /Ibrahim Sani/ });

  // Not an admin, on the team: can be made admin or removed.
  await page.getByRole("button", { name: "Actions for Ibrahim Sani" }).click();
  await expect(page.getByRole("menuitem")).toHaveText([
    "View Profile",
    "Make Admin",
    "Remove from team",
  ]);
  await page.getByRole("menuitem", { name: "Remove from team" }).click();

  // Removing asks first, and the confirmation offers an Undo.
  const confirm = page.getByRole("dialog", { name: "Remove from team" });
  await expect(confirm).toContainText(
    "Are you sure you want to remove Ibrahim Sani from your team?",
  );
  await confirm.getByRole("button", { name: "Remove" }).click();
  const removed = page.getByRole("dialog", { name: "Member removed!" });
  await expect(removed).toContainText("Ibrahim Sani has been removed from your team");
  await removed.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Ibrahim Sani is back on the team.")).toBeVisible();
  await expect(row.getByText("On team")).toBeVisible();

  await page.getByRole("button", { name: "Actions for Ibrahim Sani" }).click();
  await page.getByRole("menuitem", { name: "Remove from team" }).click();
  await page
    .getByRole("dialog", { name: "Remove from team" })
    .getByRole("button", { name: "Remove" })
    .click();
  await page
    .getByRole("dialog", { name: "Member removed!" })
    .getByRole("button", { name: "Done" })
    .click();
  await expect(row.getByText("Removed")).toBeVisible();

  // Removed: can be added back.
  await page.getByRole("button", { name: "Actions for Ibrahim Sani" }).click();
  await page.getByRole("menuitem", { name: "Add back to team" }).click();
  const restore = page.getByRole("dialog", { name: "Add back to team" });
  await expect(restore).toContainText(
    "Are you sure you want to add Ibrahim Sani back to your team?",
  );
  await restore.getByRole("button", { name: "Add back to team" }).click();
  const added = page.getByRole("dialog", { name: "Member added!" });
  await expect(added).toContainText("Ibrahim Sani has been added back to the team");
  await added.getByRole("button", { name: "Done" }).click();
  await expect(row.getByText("On team")).toBeVisible();

  // TODO(api): admin access can't be given yet, so it says so.
  await page.getByRole("button", { name: "Actions for Ibrahim Sani" }).click();
  await page.getByRole("menuitem", { name: "Make Admin" }).click();
  const grant = page.getByRole("dialog", { name: "Make admin" });
  await expect(grant).toContainText("Are you sure you want to make Ibrahim Sani an admin?");
  await grant.getByRole("button", { name: "Grant admin access" }).click();
  await expect(page.getByText("Giving admin access is coming soon.")).toBeVisible();
});

test("the banner photo can be changed and deleted", async ({ page }) => {
  await page.goto(`${hospital}/admin`);
  const photo = page.getByRole("region", { name: "Overview" }).locator("img");
  await expect(photo).toHaveAttribute("src", /dashboard-banner/);

  // Only an uploaded photo can be deleted.
  await page.getByRole("button", { name: "Banner photo options" }).click();
  await expect(page.getByRole("menuitem", { name: "Delete Photo" })).toHaveAttribute(
    "data-disabled",
  );
  await page.keyboard.press("Escape");

  const input = page.getByLabel("Banner photo", { exact: true });
  await input.setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("x"),
  });
  await expect(page.getByText("Use a JPG, PNG or WebP photo.")).toBeVisible();

  await input.setInputFiles({
    name: "ward.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      "base64",
    ),
  });
  await expect(page.getByText("Banner photo updated.")).toBeVisible();
  await expect(photo).toHaveAttribute("src", /^blob:/);

  await page.getByRole("button", { name: "Banner photo options" }).click();
  await page.getByRole("menuitem", { name: "Delete Photo" }).click();
  await page
    .getByRole("dialog", { name: "Delete banner photo" })
    .getByRole("button", { name: "Delete photo" })
    .click();
  await expect(page.getByText("Banner photo deleted.")).toBeVisible();
  await expect(photo).toHaveAttribute("src", /dashboard-banner/);
});

test("on a phone, staff show as a list with every detail", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${hospital}/admin`);

  const ibrahim = page
    .getByRole("list", { name: "Staff" })
    .getByRole("listitem")
    .filter({ hasText: "Ibrahim Sani" });
  await expect(ibrahim).toContainText("ibrahim.sani@luth.example.com");
  for (const detail of ["On team", "Nurse", "08031000411", "3 months ago", "Male"]) {
    await expect(ibrahim.getByText(detail, { exact: true })).toBeVisible();
  }
  await expect(page.getByRole("table").filter({ hasText: "Phone no." })).toBeHidden();

  await ibrahim.getByRole("button", { name: "Actions for Ibrahim Sani" }).click();
  await expect(page.getByRole("menuitem", { name: "Make Admin" })).toBeVisible();
});

test("Add Facility validates, adds the facility and invites its admin", async ({ page }) => {
  await page.goto(`${hospital}/admin`);
  await page.getByRole("button", { name: "Add Facility" }).click();
  const dialog = page.getByRole("dialog", { name: "Add Facilities" });
  await dialog.getByRole("button", { name: "Add Facility" }).click();
  for (const error of [
    "Select a facility",
    "Enter the facility's name",
    "Select a state",
    "Enter the street address",
    "Enter the admin's first name",
    "Enter the admin's last name",
    "Enter a valid phone number",
    "Enter a valid email address",
  ]) {
    await expect(dialog.getByText(error, { exact: true })).toBeVisible();
  }

  await choose(page, /^Facility/, "Pharmacy");
  await dialog.getByLabel("Facility name").fill("LUTH Pharmacy");
  await choose(page, /State/, "Lagos");
  await choose(page, /City \/ LGA/, "Alimosho");
  await dialog.getByLabel("Street address").fill("1 Ishaga Road");
  await dialog.getByLabel("Admin first name").fill("Joe");
  await dialog.getByLabel("Admin last name").fill("Doe");
  await dialog.getByLabel("Admin phone number").fill("080-123-456-78");
  await dialog.getByLabel("Admin email address").fill("joe@luth.example.com");
  await dialog.getByRole("button", { name: "Add Facility" }).click();

  await expect(dialog).toBeHidden();
  const added = page.getByRole("dialog", { name: "Facility Added!" });
  await expect(added).toContainText(
    "LUTH Pharmacy (Pharmacy) is set up, and Joe Doe is its admin. They can now add and manage staff.",
  );
  await added.getByRole("button", { name: "Done" }).click();
  await expect(added).toBeHidden();

  // Opening it again starts from a blank form; Cancel closes it.
  await page.getByRole("button", { name: "Add Facility" }).click();
  await expect(dialog.getByLabel("Admin first name")).toHaveValue("");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
});

test("Add Staff takes two steps and welcomes the new member", async ({ page }) => {
  await page.goto(`${hospital}/admin`);
  await expect(page.getByText("12 people")).toBeVisible();
  await page.getByRole("button", { name: "Add Staff" }).click();
  const dialog = page.getByRole("dialog", { name: "Add a new team member" });

  // Step 1 is checked before moving on.
  await expect(dialog.getByText("Step 1 of 2")).toBeAttached();
  await dialog.getByRole("button", { name: "Continue" }).click();
  await expect(dialog.getByText("Enter their first name")).toBeVisible();
  await expect(dialog.getByText("Select a role")).toBeVisible();

  await dialog.getByLabel("First name").fill("Joe");
  await expect(dialog.getByText("Make Joe an admin")).toBeVisible();
  await dialog.getByLabel("Last name").fill("Dave");
  await dialog.getByLabel("Phone number").fill("080-123-456-78");
  await dialog.getByRole("combobox", { name: "Role" }).click();
  await page.getByRole("option", { name: "Pharmacist" }).click();
  await dialog.getByRole("button", { name: "Continue" }).click();

  // Step 2: the welcome message fills itself in from the details.
  await expect(dialog.getByText("Step 2 of 2")).toBeAttached();
  await dialog.getByLabel("Email address").fill("joe.dave@luth.example.com");
  const message = dialog.getByRole("textbox", { name: "Message" });
  await expect(message).toContainText("Hi Joe,");
  await expect(message).toContainText("Email: joe.dave@luth.example.com");
  await expect(message).toContainText("the temporary password we’ll send you separately");
  await expect(message).toContainText("Kemi Adewale");

  await dialog.getByRole("button", { name: "Add Staff" }).click();
  const added = page.getByRole("dialog", { name: "Staff Added!" });
  await expect(added).toContainText("They’ll receive an email to get started.");
  await added.getByRole("button", { name: "Done" }).click();

  await expect(page.getByText("13 people")).toBeVisible();
  const row = page.getByRole("row", { name: /Joe Dave/ });
  await expect(row).toContainText("Pharmacist");
});

test("Staff Management filters, badges admins and removes selected staff", async ({ page }) => {
  await page.goto(`${hospital}/admin/staff`);
  await expect(page).toHaveTitle("Staff Management · DocuHealth");
  await expect(page.getByText("12 staff · 2 admins")).toBeVisible();
  const removable = page.getByRole("row", { name: /Tola Bello/ });

  // The filter narrows the list; "Admins" shows only the admins.
  await page.getByRole("combobox", { name: "Show" }).click();
  await page.getByRole("option", { name: "Admins" }).click();
  await expect(page.getByRole("row", { name: /Grace Effiong/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /Ibrahim Sani/ })).toHaveCount(0);
  await page.getByRole("combobox", { name: "Show" }).click();
  await page.getByRole("option", { name: "All Staff" }).click();

  // Ticking turns the summary into "n selected · Remove selected".
  await expect(page.getByRole("button", { name: "Remove selected from the team" })).toBeDisabled();
  await page.getByRole("checkbox", { name: "Select Ibrahim Sani" }).check();
  await page.getByRole("checkbox", { name: "Select Emeka Obi" }).check();
  await page.getByRole("checkbox", { name: "Select Tola Bello" }).check();
  await page.getByRole("checkbox", { name: "Select Fola Tola" }).check();
  await expect(page.getByText("4 selected")).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Select all on this page" })).toHaveAttribute(
    "data-state",
    "indeterminate",
  );

  // The confirmation leaves out who's already removed; ✕ keeps someone.
  await page.getByRole("button", { name: "Remove selected" }).click();
  await expect(page.getByText("Admins and staff already removed aren’t included.")).toBeVisible();
  const confirm = page.getByRole("dialog", { name: "Remove 3 staff?" });
  await expect(confirm.getByRole("listitem")).toHaveCount(3);
  await confirm.getByRole("button", { name: "Keep Tola Bello" }).click();
  await expect(page.getByRole("dialog", { name: "Remove 2 staff?" })).toBeVisible();
  await page.getByRole("button", { name: "Remove 2 staff" }).click();

  // Removed, with Undo; Done keeps the change.
  const removed = page.getByRole("dialog", { name: "2 staff removed!" });
  await removed.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("2 staff back on the team.")).toBeVisible();
  await expect(page.getByRole("row", { name: /Ibrahim Sani/ })).toContainText("On team");

  await page.getByRole("checkbox", { name: "Select Ibrahim Sani" }).check();
  await page.getByRole("checkbox", { name: "Select Emeka Obi" }).check();
  await page.getByRole("button", { name: "Remove selected" }).click();
  await page.getByRole("button", { name: "Remove 2 staff" }).click();
  await page
    .getByRole("dialog", { name: "2 staff removed!" })
    .getByRole("button", { name: "Done" })
    .click();
  await expect(page.getByRole("row", { name: /Ibrahim Sani/ })).toContainText("Removed");
  await expect(page.getByRole("row", { name: /Emeka Obi/ })).toContainText("Removed");
  await expect(removable).toContainText("On team");
  await expect(page.getByRole("checkbox", { name: "Select Ibrahim Sani" })).not.toBeChecked();

  // Keeping everyone ends on "Everyone is staying"; Undo brings the list back.
  await page.getByRole("checkbox", { name: "Select Tola Bello" }).check();
  await page.getByRole("button", { name: "Remove selected" }).click();
  await page.getByRole("button", { name: "Keep Tola Bello" }).click();
  const staying = page.getByRole("dialog", { name: "Everyone is staying" });
  await expect(staying).toContainText("You’ve kept 1 person, so no one will be removed.");
  await staying.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("dialog", { name: "Remove 1 staff?" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();

  // Select all ticks the whole page; a new page starts with nothing ticked.
  await page.getByRole("checkbox", { name: "Select all on this page" }).check();
  await expect(page.getByText("10 selected")).toBeVisible();
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.getByText("selected", { exact: false })).toHaveCount(0);

  await expect(page.getByRole("button", { name: "Refresh" })).toBeEnabled();
});

test("a staff profile shows their details, activity and access", async ({ page }) => {
  await page.goto(`${hospital}/admin/staff`);
  await page.getByRole("button", { name: "Actions for Heritech Riel" }).click();
  await page.getByRole("menuitem", { name: "View Profile" }).click();

  await expect(page).toHaveURL(`${hospital}/admin/staff/staff-3?period=month`);
  await expect(page).toHaveTitle("Heritech Riel · DocuHealth");
  await expect(page.getByRole("heading", { level: 1, name: "Heritech Riel" })).toBeVisible();
  await expect(page.getByText("Active", { exact: true })).toBeVisible();
  await expect(page.getByText("Total patients seen")).toBeVisible();
  await expect(page.getByText("What Heritech can do in DocuHealth as a nurse")).toBeVisible();

  // The period is kept in the URL and relabels the numbers.
  await choose(page, "Period", "This Week");
  await expect(page).toHaveURL(`${hospital}/admin/staff/staff-3?period=week`);
  await expect(page.getByText("Appointments this week")).toBeVisible();

  // Removing from here uses the same confirmations, and the header follows.
  await page.getByRole("button", { name: "Remove from team" }).click();
  await page
    .getByRole("dialog", { name: "Remove from team" })
    .getByRole("button", { name: "Remove" })
    .click();
  await page
    .getByRole("dialog", { name: "Member removed!" })
    .getByRole("button", { name: "Done" })
    .click();
  await expect(page.getByText("Removed", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add back to team" })).toBeVisible();

  await page.getByRole("link", { name: "Back to Staff Mgt." }).click();
  await expect(page).toHaveURL(`${hospital}/admin/staff`);
});

test("an unknown staff profile says so", async ({ page }) => {
  await page.goto(`${hospital}/admin/staff/nobody`);
  await expect(
    page.getByRole("heading", { name: "We couldn’t find this staff member" }),
  ).toBeVisible();
});

test("patient management switches tabs, filters and pages", async ({ page }) => {
  await page.goto(`${hospital}/admin/patients`);
  await expect(page).toHaveTitle("Patient Management · DocuHealth");
  await expect(page.getByText("1,284")).toBeVisible();

  const pagination = page.getByRole("navigation", { name: "Pagination" });
  await expect(pagination.getByText("Showing 1 to 6 of 8 entries")).toBeVisible();
  const yemi = page.getByText("Yemi Ojo", { exact: true }).filter({ visible: true });
  await expect(yemi).toBeVisible();
  await choose(page, "Ward", "Maternity ward");
  await expect(yemi).toHaveCount(0);

  await page.getByRole("tab", { name: /Discharged Patients/ }).click();
  await expect(page).toHaveURL(/tab=discharged/);
  await expect(page.getByText("Precious Obi").filter({ visible: true })).toBeVisible();

  await page.getByLabel("Search patients").fill("nobody");
  await expect(
    page.getByText("No patients match your search.").filter({ visible: true }),
  ).toBeVisible();
});

test("a patient profile shows their details and visits", async ({ page }) => {
  await page.goto(`${hospital}/admin/patients`);
  await page.getByRole("link", { name: "View Yemi Ojo" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/admin\/patients\/5413700000000/);
  await expect(page).toHaveTitle("Yemi Ojo · DocuHealth");
  await expect(page.getByText("yemi.ojo@email.com")).toBeVisible();

  await page.getByRole("link", { name: "Back to Patient Mgt." }).click();
  await expect(page.getByRole("heading", { name: "Patient Management" })).toBeVisible();
});

test("a patient who has never visited sees the empty states", async ({ page }) => {
  await page.goto(`${hospital}/admin/patients/5413730704707`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sola Ogunleye");
  await expect(page.getByText("No visits yet")).toBeVisible();
});

test("an unknown patient shows a way back", async ({ page }) => {
  await page.goto(`${hospital}/admin/patients/nobody`);
  await expect(page.getByRole("heading", { name: "We couldn’t find this patient" })).toBeVisible();
});
