import { expect, type Page, test } from "@playwright/test";

// Each section of the app lives on its own subdomain (src/lib/sections.ts).
const main = "http://localhost:4173";
const hospital = "http://hospital.localhost:4173";
const agent = "http://agent.localhost:4173";
const admin = "http://admin.localhost:4173";

/** Picks an option from one of our selects. */
async function choose(page: Page, field: string | RegExp, option: string) {
  await page.getByRole("combobox", { name: field }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

/** Step 1 of a patient's sign-up, up to their contact. */
async function fillAboutAda(page: Page) {
  await page.getByLabel("First name").fill("Ada");
  await page.getByLabel("Last name").fill("Okonkwo");
  await choose(page, /Gender/, "Female");
  await page.getByRole("textbox", { name: /Date of birth/ }).pressSequentially("14021990");
  await page.getByRole("checkbox").check();
}

test("login validates the form and links to the other auth pages", async ({ page }) => {
  await page.goto("/login");
  await expect(page).toHaveTitle("Log in · DocuHealth");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("Enter your email, phone number, or HIN")).toBeVisible();

  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page).toHaveURL(/\/register$/);
  await expect(page.getByRole("heading", { name: "Choose your account type" })).toBeVisible();
});

test("sign-up asks for the account type before the form", async ({ page }) => {
  await page.goto("/register");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Choose an account type")).toBeVisible();

  await page.getByText("Health Provider").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(`${hospital}/register`);
  await expect(page.getByLabel("Organization name")).toBeVisible();
});

test("password reset: email, code, then a new password", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await page.getByLabel("Email address or phone number").fill("ada@example.com");
  await page.getByRole("button", { name: "Send code" }).click();

  await expect(page.getByRole("heading", { name: "Enter your code" })).toBeVisible();
  await page.getByLabel("Verification code").pressSequentially("123456");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "Create new password" })).toBeVisible();
  await page.getByLabel("New password", { exact: true }).fill("Password123!");
  await page.getByLabel("Confirm new password").fill("Password123!");
  await page.getByRole("button", { name: "Set new password" }).click();
  await expect(page).toHaveURL(`${main}/login`);
  await expect(page.getByText("Password updated. Log in with your new password.")).toBeVisible();
});

test("individual sign-up step 1 validates and offers a switch to provider", async ({ page }) => {
  await page.goto("/register?type=individual");
  await expect(page.getByText("Step 1 of 4")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Enter your first name")).toBeVisible();
  await expect(page.getByText("Select a gender")).toBeVisible();
  await expect(page.getByText("Enter your date of birth")).toBeVisible();
  await expect(page.getByText("Enter your phone number")).toBeVisible();
  await expect(page.getByText("Accept the Terms and Privacy Policy to continue")).toBeVisible();

  await page.getByRole("link", { name: "Switch" }).click();
  await expect(page).toHaveURL(`${hospital}/register`);
});

test("individual sign-up step 2 verifies the code sent to their phone", async ({ page }) => {
  await page.goto("/register?type=individual");
  await fillAboutAda(page);
  await page.getByLabel("Phone Number").fill("0803 123 4567");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByText("Step 2 of 4")).toBeVisible();
  await expect(page.getByText(/^Enter the 6-digit code sent by SMS to/)).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Enter the 6-digit code", { exact: true })).toBeVisible();

  // "Edit number" goes back to step 1 with the answers still filled in.
  await page.getByRole("button", { name: "Edit number" }).click();
  await expect(page.getByText("Step 1 of 4")).toBeVisible();
  await expect(page.getByLabel("Phone Number")).toHaveValue("0803 123 4567");
  await expect(page.getByLabel("First name")).toHaveValue("Ada");
});

test("individual sign-up by email registers and shows the HIN", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/register?type=individual");
  await fillAboutAda(page);
  await page.getByRole("button", { name: "Use email instead" }).click();
  await page.getByRole("textbox", { name: "Email" }).fill("ada@example.com");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Step 2 of 4")).toBeVisible();
  await page.getByLabel("Verification code").pressSequentially("123456");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByText("Step 3 of 4")).toBeVisible();
  await page.getByLabel("Street address").fill("12 Allen Avenue");
  await page.getByLabel("City or town").fill("Ikeja");
  await page.getByLabel("Country").fill("Nigeria");
  await choose(page, /State/, "Lagos");
  await page.getByLabel("Emergency contact’s name").fill("Chidi Okonkwo");
  await page.getByLabel("Emergency contact’s phone").fill("0803 765 4321");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByText("Step 4 of 4")).toBeVisible();
  await page.getByRole("button", { name: "Create Account" }).click();
  await expect(page.getByText("Enter your 11-digit NIN")).toBeVisible();

  await page.locator("#nin").fill("123-456-789-01");
  await page.locator("#password").fill("Password123!");
  await page.locator("#confirmPassword").fill("Password123!");
  await page.getByRole("button", { name: "Create Account" }).click();

  const dialog = page.getByRole("dialog", { name: "Account created!" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "Copy HIN" }).click();
  await expect(page.getByText("HIN copied", { exact: true })).toBeVisible();
  expect(await page.evaluate("navigator.clipboard.readText()")).toBe("1234567890123");
  await dialog.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("provider sign-up validates the facility details", async ({ page }) => {
  await page.goto(`${hospital}/register`);
  await expect(page.getByRole("heading", { name: "Register your facility" })).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Select an organisation type")).toBeVisible();
  await expect(page.getByText("Enter your organisation's name")).toBeVisible();

  await choose(page, /Organi[sz]ation Type/i, "Pharmacy / Chemist");
  await expect(page.getByText("Select an organisation type")).toBeHidden();

  await page.getByRole("link", { name: "Switch" }).click();
  await expect(page).toHaveURL(`${main}/register?type=individual`);
});

test("provider sign-up submits the application", async ({ page }) => {
  await page.goto(`${hospital}/register`);
  await choose(page, /Organi[sz]ation Type/i, "Hospital / Clinic");
  await page.getByLabel(/Organi[sz]ation name/i).fill("Lagos University Teaching Hospital");
  await page.getByLabel("Official Email").fill("admin@luth.example.com");
  await page.getByLabel("Phone Number").fill("+2348023456789");
  await page.getByRole("button", { name: "Continue" }).click();

  const dialog = page.getByRole("dialog", { name: "Application submitted!" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(page).toHaveURL(`${main}/`);
});

test("facility verification: admin details, their code, then documents", async ({ page }) => {
  await page.goto(`${hospital}/verify`);
  await expect(page.getByText("Link expired")).toBeVisible();

  await page.goto(`${hospital}/verify?token=abc123&application=app-1`);
  await expect(page.getByText("Step 1 of 2")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Enter the admin's first name")).toBeVisible();
  await page.getByLabel("First name").fill("Tunde");
  await page.getByLabel("Last name").fill("Adeyemi");
  await page.locator("#email").fill("tunde@luth.example.com");
  await page.locator("#phone").fill("+2348034567890");
  await choose(page, /Gender/, "Male");
  await choose(page, /Role/, "Doctor");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "Verify admin email" })).toBeVisible();
  await page.getByLabel("Verification code").pressSequentially("123456");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByText("Step 2 of 2")).toBeVisible();
  await page.getByRole("button", { name: "Submit application" }).click();
  await expect(page.getByText("Upload at least one document")).toBeVisible();

  await page.locator("#documents").setInputFiles([
    { name: "cac-certificate.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF") },
    { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hi") },
  ]);
  await expect(page.getByText("cac-certificate.pdf")).toBeVisible();
  await expect(page.getByText("Use PDF, JPG or PNG files")).toBeVisible();
  await page.getByRole("button", { name: "Remove notes.txt" }).click();
  await expect(page.getByText("Use PDF, JPG or PNG files")).toBeHidden();

  await choose(page, /State/, "Lagos");
  await choose(page, /City|LGA/, "Ikeja");
  await page.locator("#street").fill("12 Allen Avenue");
  await page.getByRole("button", { name: "Submit application" }).click();

  const dialog = page.getByRole("dialog", { name: "Application Submitted!" });
  await expect(dialog).toContainText("has completed verification");
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(page).toHaveURL(`${main}/`);
});

test("the old field agent link goes to DocuHealth's admin site", async ({ page }) => {
  await page.goto(`${agent}/register-hospital`);
  await expect(page).toHaveURL(new RegExp(`^${admin}/`));
});

test("a DocuHealth admin registers a facility in three steps", async ({ page }) => {
  await page.goto(`${admin}/register-facility`);
  await expect(page.getByText("Step 1 of 3")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Select a facility type")).toBeVisible();

  await page.getByLabel("Hospital name").fill("Havannah Hospital");
  await choose(page, /Facility type/, "Hospital / Clinic");
  await choose(page, /Ownership/, "Private");
  await page.locator("#rcNumber").fill("RC 1234567");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByText("Step 2 of 3")).toBeVisible();
  await choose(page, /State/, "Lagos");
  await choose(page, /LGA/, "Ikeja");
  await page.locator("#streetAddress").fill("12 Allen Avenue");
  await page.locator("#phone").fill("+2348056789012");
  await page.locator("#email").fill("hello@havannah.example.com");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByText("Step 3 of 3")).toBeVisible();
  await page.getByLabel("First name").fill("Tunde");
  await page.getByLabel("Last name").fill("Adeyemi");
  await page.locator("#email").fill("tunde@havannah.example.com");
  await page.locator("#phone").fill("+2348034567890");
  await choose(page, /Gender/, "Male");
  await choose(page, /Role/, "Doctor");
  await page.getByRole("button", { name: "Register hospital" }).click();

  const dialog = page.getByRole("dialog", { name: "Hospital Registered!" });
  await expect(dialog).toContainText(
    "Havannah Hospital has been added to DocuHealth. We’ve emailed Tunde at tunde@havannah.example.com",
  );
});

test("hospital login validates the form and links to registration", async ({ page }) => {
  await page.goto(`${hospital}/`);
  await expect(page).toHaveURL(`${hospital}/login`);
  await expect(page).toHaveTitle("Hospital log in · DocuHealth");
  await expect(page.getByRole("heading", { name: "Log in to your facility" })).toBeVisible();
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("Enter your email address or phone number")).toBeVisible();
  await expect(page.getByText("Enter your password")).toBeVisible();

  await page.getByRole("link", { name: "Register your facility" }).click();
  await expect(page).toHaveURL(`${hospital}/register`);

  await page.goto(`${hospital}/login`);
  await page.getByRole("link", { name: "Switch" }).click();
  await expect(page).toHaveURL(`${main}/login`);
});

test("hospital password reset: email, code, then a new password", async ({ page }) => {
  await page.goto(`${hospital}/login`);
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page).toHaveURL(`${hospital}/forgot-password`);
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();

  await page.getByLabel("Email address").fill("admin@luth.example.com");
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByRole("heading", { name: "Verify your email" })).toBeVisible();
  await expect(page.getByText(/^Enter the 6-digit code sent by email to/)).toBeVisible();

  // "Edit email" goes back to the email with it still filled in.
  await page.getByRole("button", { name: "Edit email" }).click();
  await expect(page.getByLabel("Email address")).toHaveValue("admin@luth.example.com");
  await page.getByRole("button", { name: "Send code" }).click();

  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Enter the 6-digit code", { exact: true })).toBeVisible();
  await page.getByLabel("Verification code").pressSequentially("123456");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "Create new password" })).toBeVisible();
  await page.getByLabel("New password", { exact: true }).fill("Password123!");
  await page.getByLabel("Confirm new password").fill("Password124!");
  await page.getByRole("button", { name: "Set new password" }).click();
  await expect(page.getByText("Passwords do not match")).toBeVisible();

  await page.getByLabel("Confirm new password").fill("Password123!");
  await page.getByRole("button", { name: "Set new password" }).click();
  await expect(page).toHaveURL(`${hospital}/login`);
  await expect(page.getByText("Password updated. Log in with your new password.")).toBeVisible();
});
