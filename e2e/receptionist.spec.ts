import { expect, type Page, test } from "@playwright/test";

// The hospital section lives on its own subdomain (src/lib/sections.ts); data comes from the
// mock API (src/mocks/receptionist.ts).
const hospital = "http://hospital.localhost:4173";

/** Picks an option from one of our selects. */
async function choose(page: Page, field: string | RegExp, option: string) {
  await page.getByRole("combobox", { name: field }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

test("dashboard greets the receptionist and shows today's numbers", async ({ page }) => {
  await page.goto(`${hospital}/receptionist`);
  await expect(page).toHaveTitle("Dashboard · DocuHealth");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Kemi");
  await expect(
    page.getByRole("main").getByText("Lagos University Teaching Hospital").first(),
  ).toBeVisible();

  const overview = page.getByRole("region", { name: "Overview" });
  await expect(overview.getByText("Total Check-ins")).toBeVisible();
  await expect(overview.getByText("vs. last week")).toBeVisible();
});

test("appointment tabs and search filter the list", async ({ page }) => {
  await page.goto(`${hospital}/receptionist`);
  const today = page.getByRole("list", { name: "Today’s appointments" });
  await expect(today.getByRole("listitem")).toHaveCount(5);
  await expect(today.getByText("Daniel Martins")).toBeVisible();

  await page.getByRole("tab", { name: /Tomorrow/ }).click();
  await expect(page.getByText("Kelechi Nnamdi")).toBeVisible();
  await expect(page.getByText("Daniel Martins")).toBeHidden();

  await page.getByLabel("Search appointments").fill("nobody");
  await expect(page.getByText("No appointments match “nobody”.")).toBeVisible();
});

test("checking a patient out takes them off the queue", async ({ page }) => {
  await page.goto(`${hospital}/receptionist`);
  await page.getByRole("button", { name: /^View all in queue/ }).click();
  await page.getByRole("button", { name: "Check out Chinonso Okafor" }).click();
  const dialog = page.getByRole("dialog", { name: "Check-out Patient" });
  await dialog.getByRole("button", { name: "Complete Check-out" }).click();
  await expect(page.getByText("Chinonso Okafor is checked out.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Check out Chinonso Okafor" })).toBeHidden();
});

test("sidebar reaches the receptionist's other sections", async ({ page }) => {
  await page.goto(`${hospital}/receptionist`);
  await page.getByRole("link", { name: "Appointments", exact: true }).click();
  await expect(page).toHaveURL(`${hospital}/receptionist/appointments?view=day`);
  await expect(page.getByRole("heading", { level: 1, name: /Appointment/ })).toBeVisible();
});

test("check-in finds a patient by HIN, or offers to register them", async ({ page }) => {
  await page.goto(`${hospital}/receptionist`);
  await page.getByRole("button", { name: "Check-in patient" }).click();
  const dialog = page.getByRole("dialog", { name: "Check-in patient" });

  const hin = dialog.getByLabel("Enter HIN");
  await hin.fill("1233456789000");
  await expect(hin).toHaveValue("123-345-678-9000");
  await expect(dialog.getByText("Adeola Williams")).toBeVisible();

  await hin.fill("9999999999900");
  await expect(dialog.getByText("No patients found")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Register Patient" })).toBeVisible();
});

test("a patient's profile shows their details and linked accounts", async ({ page }) => {
  await page.goto(`${hospital}/receptionist/patients/1233456789000`);
  await expect(page.getByRole("heading", { name: "Adeola Williams" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to home" })).toBeVisible();
  await expect(page.getByText("Dependent Account")).toBeVisible();
  await expect(page.getByRole("tab", { name: /All Visits/ })).toBeVisible();

  // A dependent's profile lists the proxies managing it instead.
  await page.getByRole("link", { name: "View Samuel Williams" }).click();
  await expect(page.getByRole("heading", { name: "Samuel Williams" })).toBeVisible();
  await expect(page.getByText("Dependent", { exact: true })).toBeVisible();
  await expect(page.getByText("Proxy Account")).toBeVisible();
  await expect(page.getByText("Mother", { exact: true }).filter({ visible: true })).toBeVisible();
});

test("a walk-in is checked in, then checked out with a follow-up offered", async ({ page }) => {
  await page.goto(`${hospital}/receptionist`);
  await page.getByRole("button", { name: "Check-in patient" }).click();
  const checkIn = page.getByRole("dialog", { name: "Check-in patient" });
  await checkIn.getByLabel("Enter HIN").fill("1233456789100");
  await checkIn.getByRole("button", { name: "Check in Samuel Williams" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Check in", exact: true }).click();
  await expect(page.getByText("Samuel Williams is checked in.")).toBeVisible();

  await page.getByRole("button", { name: /^View all in queue/ }).click();
  await page.getByRole("button", { name: "Check out Samuel Williams" }).click();
  const dialog = page.getByRole("dialog", { name: "Check-out Patient" });
  await expect(dialog.getByText("No appointment requests")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Book Appointment" })).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).first().click();
  await expect(dialog).toBeHidden();
});

test("registering a patient verifies their phone, then shows their new HIN", async ({ page }) => {
  await page.goto(`${hospital}/receptionist`);
  await page.getByRole("button", { name: "Register patient" }).click();
  await page.getByText("Register a patient aged 18 or over").click();
  await page.getByRole("button", { name: "Continue" }).click();

  // Nothing filled in: step 1 says what's missing and stays put.
  let dialog = page.getByRole("dialog", { name: "Patient Information" });
  await dialog.getByRole("button", { name: "Continue" }).click();
  await expect(dialog.getByText("Enter the patient's first name")).toBeVisible();

  await dialog.getByLabel("First name").fill("Bola");
  await dialog.getByLabel("Last name").fill("Adekunle");
  await choose(page, /Gender/, "Male");
  await dialog.getByRole("textbox", { name: /Date of birth/ }).pressSequentially("12041990");
  await dialog.getByLabel("Phone Number").fill("0803 111 2233");
  await dialog.getByRole("button", { name: "Continue" }).click();

  dialog = page.getByRole("dialog", { name: "Verify account" });
  await expect(dialog.getByText(/sent by SMS to/)).toBeVisible();
  const code = dialog.getByLabel("Verification code");
  await code.fill("000000");
  await dialog.getByRole("button", { name: "Continue" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await code.clear();
  await code.fill("123456");
  await dialog.getByRole("button", { name: "Continue" }).click();

  dialog = page.getByRole("dialog", { name: "Address & account details" });
  await dialog.getByLabel("Street address").fill("12 Allen Avenue");
  await dialog.getByLabel("City or town").fill("Ikeja");
  await dialog.getByLabel("Country").fill("Nigeria");
  await choose(page, /^State/, "Lagos");
  await dialog.getByLabel("Emergency contact’s name").fill("Tunde Adekunle");
  await dialog.getByLabel("Emergency contact’s phone").fill("0802 345 6789");
  await dialog.locator("#patientNin").fill("12345678901");
  await dialog.locator("#patientPassword").fill("Welcome123!");
  await dialog.locator("#patientConfirmPassword").fill("Welcome123!");
  await dialog.getByRole("button", { name: "Register" }).click();

  const created = page.getByRole("dialog", { name: "Account Created!" });
  await expect(created.getByText(/HIN: \d{3}-\d{3}-\d{3}-\d{4}/)).toBeVisible();
  await created.getByRole("button", { name: "Done" }).click();
  await expect(created).toBeHidden();
});

test("booking an appointment from a patient's profile", async ({ page }) => {
  await page.goto(`${hospital}/receptionist/patients/1233456789000`);
  await page.getByRole("button", { name: "Book an appointment" }).click();
  const dialog = page.getByRole("dialog", { name: "Appointment Details" });
  await expect(dialog.getByText("Adeola Williams")).toBeVisible();

  await dialog.getByRole("button", { name: "Book Appointment" }).click();
  await expect(dialog.getByText("Choose who they’ll see")).toBeVisible();
  await expect(dialog.getByText("Enter a date as DD/MM/YYYY")).toBeVisible();
  await dialog.getByRole("combobox", { name: /Who they’ll see/ }).click();
  await page.getByRole("option").first().click();

  // Typed: digits only, the slashes go in by themselves.
  const date = dialog.getByRole("textbox", { name: "Date" });
  await date.pressSequentially("01012020");
  await expect(date).toHaveValue("01/01/2020");
  await dialog.getByRole("button", { name: "Book Appointment" }).click();
  await expect(dialog.getByText("Pick a date from today on")).toBeVisible();

  // Picked: the 15th of next month from the calendar.
  await dialog.getByRole("button", { name: "Choose a date" }).click();
  await page.getByRole("button", { name: /next month/i }).click();
  await page.getByRole("button", { name: /15th/ }).click();
  const next = new Date();
  next.setDate(1);
  next.setMonth(next.getMonth() + 1);
  const month = String(next.getMonth() + 1).padStart(2, "0");
  await expect(date).toHaveValue(`15/${month}/${next.getFullYear()}`);

  const time = dialog.getByRole("textbox", { name: "Time" });
  await dialog.getByRole("button", { name: "Choose a time" }).click();
  await page.getByRole("button", { name: "10 hour" }).click();
  await page.getByRole("button", { name: "30 minute" }).click();
  await expect(time).toHaveValue("10:30");
  await dialog.getByLabel("Add note").fill("Review blood test results.");
  await dialog.getByRole("button", { name: "Book Appointment" }).click();

  const booked = page.getByRole("dialog", { name: "Appointment booked!" });
  await expect(booked).toBeVisible();
  await booked.getByRole("button", { name: "Done" }).click();
  await expect(booked).toBeHidden();
});
