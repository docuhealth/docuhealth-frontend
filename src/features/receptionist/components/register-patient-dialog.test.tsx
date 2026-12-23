import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { RegisterPatientDialog } from "@/features/receptionist/components/register-patient-dialog";
import { server } from "@/mocks/node";
import { pickOption, renderWithProviders } from "@/test/render";

const navigate = vi.fn();
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useNavigate: () => navigate,
}));

/** Clears a field first: dev prefill may have filled it already. */
async function fill(user: UserEvent, label: RegExp, value: string) {
  const field = screen.getByLabelText(label);
  await user.clear(field);
  await user.type(field, value);
}

/** Picks from one of the dialog's selects. */
async function choose(user: UserEvent, label: RegExp, option: string) {
  await user.click(screen.getByRole("combobox", { name: label }));
  await pickOption(option);
}

async function findGuardian(user: UserEvent, hin: string) {
  await screen.findByRole("dialog", { name: "Who is bringing the child?" });
  await fill(user, /Enter HIN/, hin);
  await screen.findByText("1 match");
  await user.click(screen.getByRole("button", { name: "Continue" }));
}

async function linkAs(user: UserEvent, relationship: string) {
  await screen.findByRole("dialog", { name: "Link guardian and child" });
  await choose(user, /Relationship to child/, relationship);
  await choose(user, /How did you confirm it/, "Birth certificate");
  await user.click(screen.getByRole("button", { name: "Continue" }));
}

/** Opens and closes the dialog as the dashboard does. */
function Harness() {
  const [open, setOpen] = useState(true);
  return <RegisterPatientDialog open={open} onOpenChange={setOpen} />;
}

describe("RegisterPatientDialog", () => {
  // TODO(api): an existing child can't be linked to a second adult yet, so that step says so.
  it("registers a child with a guardian, then says linking a second adult isn't available yet", async () => {
    const { user } = renderWithProviders(<Harness />);

    await user.click(screen.getByRole("radio", { name: /Kid \(Dependent\)/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));

    // Adeola Williams (36) brings the child.
    await findGuardian(user, "1233456789000");

    await screen.findByRole("dialog", { name: "Who is the child?" });
    expect(screen.getByText("Guardian")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Register new child" }));
    await fill(user, /First name/, "Chidi");
    await fill(user, /Last name/, "Williams");
    await fill(user, /Date of birth/, "14032019");
    await choose(user, /Gender/, "Male");
    await user.click(screen.getByRole("button", { name: "Register child" }));

    // The mock refuses a `confirmed_by` that isn't on the API's list, or "Other" with no text.
    await screen.findByRole("dialog", { name: "Link guardian and child" });
    await choose(user, /Relationship to child/, "Mother");
    await choose(user, /How did you confirm it/, "Other");
    await fill(user, /What confirmed it/, " ");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("Enter what confirmed it")).toBeInTheDocument();
    await fill(user, /What confirmed it/, "Letter from the clinic");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    const registered = await screen.findByRole("dialog", { name: "Child registered!" });
    expect(registered).toHaveTextContent("Chidi Williams is linked to Adeola Williams.");
    expect(registered).toHaveTextContent(/Kid’s HIN: \d{3}-\d{3}-\d{3}-\d{4}/);

    // Tunde Williams links to the same child, straight from the guardian to the link.
    await user.click(within(registered).getByRole("button", { name: "Add second adult" }));
    await findGuardian(user, "1233456789300");
    await linkAs(user, "Father");
    expect(
      await screen.findByText(/Linking a child already on record isn’t available yet/),
    ).toBeInTheDocument();
  });

  // TODO(api): desk signup requires a date of birth, which the design's form doesn't ask for.
  it("offers to create a guardian when nobody has the HIN, and texts them a code", async () => {
    const { user } = renderWithProviders(<Harness />);

    await user.click(screen.getByRole("radio", { name: /Kid \(Dependent\)/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByRole("dialog", { name: "Who is bringing the child?" });
    await fill(user, /Enter HIN/, "9999999999900");
    expect(await screen.findByText("No guardian found")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Create new guardian" }));
    await screen.findByRole("dialog", { name: "Guardian Information" });
    // One contact: their phone gets the code, and there's no email field.
    expect(screen.queryByLabelText(/Email/)).toBeNull();
    await fill(user, /First name/, "Adaeze");
    await fill(user, /Last name/, "Okafor");
    await choose(user, /Gender/, "Female");
    await fill(user, /Phone Number/, "0803 412 7781");
    await user.clear(screen.getByLabelText(/Date of birth/));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    // The API needs a date of birth, so the form asks for it.
    expect(await screen.findByText("Enter a date as DD/MM/YYYY")).toBeInTheDocument();
    await fill(user, /Date of birth/, "30/09/1988");
    await user.click(screen.getByRole("button", { name: "Continue" }));

    // The code goes to the phone, masked as the API reports it.
    expect(
      await screen.findByText("Enter the 6-digit code sent by SMS to +234••••••7781."),
    ).toBeInTheDocument();
  });

  it("sends a guardian's code to their email instead, which they must then give", async () => {
    const sent: unknown[] = [];
    server.events.on("request:start", async ({ request }) => {
      if (request.url.endsWith("/api/auth/signup/desk")) sent.push(await request.clone().json());
    });
    const { user } = renderWithProviders(<Harness />);

    await user.click(screen.getByRole("radio", { name: /Kid \(Dependent\)/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByRole("dialog", { name: "Who is bringing the child?" });
    await fill(user, /Enter HIN/, "9999999999900");
    await user.click(await screen.findByRole("button", { name: "Create new guardian" }));
    await screen.findByRole("dialog", { name: "Guardian Information" });
    await fill(user, /First name/, "Adaeze");
    await fill(user, /Last name/, "Okafor");
    await choose(user, /Gender/, "Female");
    await fill(user, /Date of birth/, "30/09/1988");
    await fill(user, /Phone Number/, "+234 803 412 7781");

    await user.click(screen.getByRole("button", { name: "Use email instead" }));
    expect(screen.getByLabelText(/Email/)).toBeRequired();
    expect(screen.queryByLabelText(/Phone Number/)).toBeNull();
    await user.clear(screen.getByLabelText(/Email/));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("Enter the email the code should go to")).toBeInTheDocument();

    await fill(user, /Email/, "adaeze@email.com");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(
      await screen.findByText("Enter the 6-digit code sent by email to a***@email.com."),
    ).toBeInTheDocument();
    expect(screen.getByText(/Didn’t receive the email\?/)).toBeInTheDocument();
    // Only the email went: the phone typed before switching isn't sent.
    expect(sent.at(-1)).toMatchObject({ email: "adaeze@email.com" });
    expect(sent.at(-1)).not.toHaveProperty("phone");
    server.events.removeAllListeners();
  });

  it("asks only for the contact the code goes to", async () => {
    const { user } = renderWithProviders(<Harness />);

    await user.click(screen.getByRole("radio", { name: /Adult/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByRole("dialog", { name: "Patient Information" });
    await fill(user, /First name/, "Ada");
    await fill(user, /Last name/, "Obi");
    await choose(user, /Gender/, "Female");
    await fill(user, /Date of birth/, "12/04/1990");
    await user.clear(screen.getByLabelText(/Phone Number/));

    // The phone gets the code: it's the only contact asked for.
    expect(screen.getByLabelText(/Phone Number/)).toBeRequired();
    expect(screen.queryByLabelText(/Email/)).toBeNull();
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(
      await screen.findByText("Enter the phone number the code should go to"),
    ).toBeInTheDocument();

    // Switched to email: now the email is asked for instead.
    await user.click(screen.getByRole("button", { name: "Use email instead" }));
    expect(screen.getByLabelText(/Email/)).toBeRequired();
    expect(screen.queryByLabelText(/Phone Number/)).toBeNull();
    expect(
      screen.queryByText("Enter the phone number the code should go to"),
    ).not.toBeInTheDocument();
    await fill(user, /Email/, "ada.obi@email.com");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(
      await screen.findByText("Enter the 6-digit code sent by email to a***@email.com."),
    ).toBeInTheDocument();
  });

  it("refuses a NIN another patient holds, and says to find them instead", async () => {
    const { user } = renderWithProviders(<Harness />);

    await user.click(screen.getByRole("radio", { name: /Adult/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByRole("dialog", { name: "Patient Information" });
    await fill(user, /First name/, "Ada");
    await fill(user, /Last name/, "Obi");
    await choose(user, /Gender/, "Female");
    await fill(user, /Date of birth/, "12/04/1990");
    await fill(user, /Phone Number/, "0803 111 2233");
    await user.click(screen.getByRole("button", { name: "Continue" }));

    const code = await screen.findByLabelText("Verification code");
    await user.clear(code);
    await user.type(code, "123456");
    await user.click(screen.getByRole("button", { name: "Continue" }));

    await screen.findByRole("dialog", { name: "Address & account details" });
    await fill(user, /Street address/, "12 Allen Avenue");
    await fill(user, /City or town/, "Ikeja");
    await user.click(screen.getByRole("combobox", { name: /^State/ }));
    await pickOption("Lagos");
    await fill(user, /Emergency contact’s name/, "Tunde Obi");
    await fill(user, /Emergency contact’s phone/, "0802 345 6789");
    await fill(user, /^NIN/, "11111111111");
    await fill(user, /^Password/, "Welcome123!");
    await fill(user, /Confirm Password/, "Welcome123!");
    await user.click(screen.getByRole("button", { name: "Register" }));

    expect(await screen.findByText("A patient with this NIN already exists.")).toBeInTheDocument();
    expect(screen.getByText(/don’t register them again/)).toBeInTheDocument();
  });
});
