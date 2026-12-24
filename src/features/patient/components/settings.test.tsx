import { useMutation } from "@tanstack/react-query";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type * as Pending from "@/features/patient/api/pending-settings";
import type {
  AccountProfile,
  Activity,
  Device,
  SecuritySettings,
} from "@/features/patient/api/pending-settings";
import { SettingsPage } from "@/features/patient/components/settings-page";
import type { SettingsTab } from "@/features/patient/lib/settings";
import { HttpResponse, http } from "msw";
import { env } from "@/env";
import { server } from "@/mocks/node";
import { useAuthStore } from "@/stores/auth-store";
import { renderWithRouter } from "@/test/render";

// Devices, activity and the sign-in settings are TODO(api) and empty off the mock dev server, so
// the demo data is handed to the pending queries here, and signing out and saving the sign-in
// settings are faked. Confirming a sign-in and the notification settings aren't, so they fail as
// they would on staging. The Account tab's NIN, birth date, sex and address are handed in too.
// Changing the password, details, email and deleting the account are real (the mock API's, where
// the password "wrong-password" is refused).
const pending = vi.hoisted(() => ({
  devices: [] as unknown[],
  activity: [] as unknown[],
  saved: [] as unknown[],
  signedOut: [] as string[],
  signedOutOthers: 0,
  profile: null as unknown,
}));

vi.mock("@/features/patient/api/pending-settings", async (importOriginal) => {
  const actual = await importOriginal<typeof Pending>();
  return {
    ...actual,
    accountProfileQuery: () => ({
      ...actual.accountProfileQuery(),
      queryFn: () => Promise.resolve(pending.profile as AccountProfile),
    }),
    devicesQuery: () => ({
      ...actual.devicesQuery(),
      queryFn: () => Promise.resolve(pending.devices as Device[]),
    }),
    activityQuery: () => ({
      ...actual.activityQuery(),
      queryFn: () => Promise.resolve(pending.activity as Activity[]),
    }),
    useSaveSecuritySettings: () =>
      useMutation({
        mutationFn: (settings: SecuritySettings) => {
          pending.saved.push(settings);
          return Promise.resolve(settings);
        },
      }),
    useSignOutDevice: () =>
      useMutation({
        mutationFn: (id: string) => {
          pending.signedOut.push(id);
          return Promise.resolve({});
        },
      }),
    useSignOutOtherDevices: () =>
      useMutation({
        mutationFn: () => {
          pending.signedOutOthers += 1;
          return Promise.resolve({});
        },
      }),
  };
});

const demoDevices: Device[] = [
  {
    id: "dev-iphone",
    name: "iPhone 17",
    kind: "phone",
    system: "iOS 26.1",
    location: "Lagos",
    lastActiveAt: new Date().toISOString(),
    current: true,
  },
  {
    id: "dev-ipad",
    name: "iPad",
    kind: "tablet",
    system: "iPadOS 26.1",
    location: "Lagos",
    lastActiveAt: "2026-09-28T07:41:00",
    current: false,
  },
  {
    id: "dev-samsung",
    name: "Samsung Galaxy A54",
    kind: "phone",
    system: null,
    location: "Abuja",
    lastActiveAt: "2026-08-02T18:20:00",
    current: false,
  },
];

const newSignIn: Activity = {
  id: "act-ipad",
  kind: "sign_in",
  at: new Date().toISOString(),
  isNew: true,
  by: null,
  signIn: {
    deviceId: "dev-ipad",
    device: "iPad",
    system: "iPadOS 26.1",
    location: "Lagos, Nigeria",
    method: "HIN + password",
    appVersion: "2.4.0",
  },
};

const profile: AccountProfile = {
  ninLastFour: "4821",
  ninVerified: true,
  dob: "1990-05-14",
  gender: "male",
  street: "12 Admiralty Way",
  city: "Lekki",
  state: "Lagos",
  photoUrl: null,
  emergencyName: "Ngozi Okafor",
  emergencyPhone: "+2348029876543",
};

const typePasswords = async (
  user: ReturnType<typeof renderPage>["user"],
  dialog: HTMLElement,
  current: string,
) => {
  await user.type(within(dialog).getByLabelText(/^Current password/), current);
  await user.type(within(dialog).getByLabelText(/^New password/), "new-password1!");
  await user.type(within(dialog).getByLabelText(/^Confirm password/), "new-password1!");
};

function Settings({ initial }: { initial: SettingsTab }) {
  const [tab, setTab] = useState(initial);
  return <SettingsPage tab={tab} onTab={setTab} />;
}

const renderPage = (tab: SettingsTab = "account") => renderWithRouter(<Settings initial={tab} />);

beforeEach(() => {
  pending.devices = [];
  pending.activity = [];
  pending.saved = [];
  pending.signedOut = [];
  pending.signedOutOthers = 0;
  pending.profile = profile;
  try {
    localStorage.clear();
  } catch {
    // No storage: the language tab starts from "Use app language" anyway.
  }
  useAuthStore.getState().setSession({
    accountType: "patient",
    actingAs: [{ as: "self" }],
    user: {
      id: "me",
      name: "Chinonso Okafor",
      email: "c@example.com",
      role: "patient",
      hin: "1234567890123",
      phone: "+234 801 234 4410",
    },
  });
});

describe("Settings", () => {
  it("shows the account and switches tabs", async () => {
    const { user } = renderPage();
    const details = await screen.findByRole("list", { name: "Your details" });
    expect(details).toHaveTextContent("Chinonso Okafor");
    expect(details).toHaveTextContent("•••• ••• 4821");
    expect(within(details).getByLabelText("Verified")).toBeInTheDocument();
    expect(details).toHaveTextContent("14 May 1990");
    expect(details).toHaveTextContent("c@example.com");
    expect(details).toHaveTextContent("+234 801 234 4410");
    expect(details).toHaveTextContent("Male");
    expect(details).toHaveTextContent("12 Admiralty Way, Lekki, Lagos");
    expect(screen.getByRole("tab", { name: "Account" })).toHaveAttribute("aria-selected", "true");

    await user.click(screen.getByRole("tab", { name: "Security & devices" }));
    expect(await screen.findByText("Face ID / fingerprint")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Notifications" }));
    expect(await screen.findByText("Rescheduled appointments")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Language" }));
    expect(screen.getByRole("radio", { name: "Use app language" })).toBeChecked();
  });

  it("says what's missing when the details can't be read", async () => {
    pending.profile = {
      ...profile,
      ninLastFour: null,
      dob: null,
      gender: null,
      street: null,
      city: null,
      state: null,
    };
    renderPage();
    const details = await screen.findByRole("list", { name: "Your details" });
    expect(within(details).getAllByText("Not added")).toHaveLength(4);
  });

  it("changes the password, and says when the current one is wrong", async () => {
    const { user } = renderPage();
    await user.click(await screen.findByRole("button", { name: /^Password/ }));
    const dialog = await screen.findByRole("dialog", { name: "Change password" });
    const rules = within(dialog).getByRole("list", { name: "Password rules" });
    expect(rules).toHaveTextContent("At least 8 characters(not yet)");
    await typePasswords(user, dialog, "wrong-password");
    expect(rules).toHaveTextContent("Includes a symbol (e.g. ! @ #)(done)");
    expect(rules).toHaveTextContent("Passwords match(done)");
    await user.click(within(dialog).getByRole("button", { name: "Save password" }));
    expect(await screen.findByText(/Wrong password/)).toBeInTheDocument();

    await user.clear(within(dialog).getByLabelText(/^Current password/));
    await user.type(within(dialog).getByLabelText(/^Current password/), "old-password-1");
    await user.click(within(dialog).getByRole("button", { name: "Save password" }));
    // A password change signs the account out everywhere, this browser included.
    expect(
      await screen.findByText("Password changed. Sign in with your new password."),
    ).toBeInTheDocument();
    expect(useAuthStore.getState().session).toBeNull();
  });

  it("edits the address, with the name, NIN and birth date locked", async () => {
    const { user } = renderPage();
    await user.click(await screen.findByRole("button", { name: /^Address/ }));
    const dialog = await screen.findByRole("dialog", { name: "Edit details" });
    expect(within(dialog).getByLabelText(/^Full Name/)).toBeDisabled();
    expect(within(dialog).getByLabelText(/^NIN/)).toHaveValue("•••• ••• 4821");
    expect(within(dialog).getByLabelText(/^Date of birth/)).toBeDisabled();
    // The NIN is verified, so the sex is locked too.
    expect(within(dialog).getByLabelText(/^Gender/)).toBeDisabled();
    expect(dialog).toHaveTextContent("Ask the front desk to correct them");
    const sent: unknown[] = [];
    server.events.on("request:start", async ({ request }) => {
      if (request.method === "PATCH" && request.url.endsWith("/api/patients/profile")) {
        sent.push(await request.clone().json());
      }
    });
    const street = within(dialog).getByLabelText(/^Street address/);
    await user.clear(street);
    await user.type(street, "5 Bourdillon Road");
    const phone = within(dialog).getByLabelText(/Emergency contact’s phone/);
    await user.clear(phone);
    await user.type(phone, "0805 111 2222");
    await user.click(within(dialog).getByRole("button", { name: "Save Changes" }));
    expect(await screen.findByText("Your details are updated.")).toBeInTheDocument();
    // Only what changed is sent: nothing locked, nothing untouched.
    expect(sent).toEqual([
      { street: "5 Bourdillon Road", emergency_contact_phone: "0805 111 2222" },
    ]);
    server.events.removeAllListeners();
    const details = await screen.findByRole("list", { name: "Your details" });
    expect(details).toHaveTextContent("5 Bourdillon Road, Lekki, Lagos");
    expect(details).toHaveTextContent("Ngozi Okafor · +2348051112222");
  });

  it("changes the email with the password and a code", async () => {
    const { user } = renderPage();
    await user.click(await screen.findByRole("button", { name: /^Email address/ }));
    const dialog = await screen.findByRole("dialog", { name: "Change email" });
    await user.type(within(dialog).getByLabelText(/^New email/), "new@example.com");
    await user.type(within(dialog).getByLabelText(/Your password/), "wrong-password");
    await user.click(within(dialog).getByRole("button", { name: "Send code" }));
    expect(await within(dialog).findByText("Incorrect password.")).toBeInTheDocument();
    await user.clear(within(dialog).getByLabelText(/Your password/));
    await user.type(within(dialog).getByLabelText(/Your password/), "my-password");
    await user.click(within(dialog).getByRole("button", { name: "Send code" }));

    const verify = await screen.findByRole("dialog", { name: "Verify account" });
    expect(verify).toHaveTextContent("sent to new@example.com");
    expect(within(verify).getByRole("button", { name: /Send again in 1:00/ })).toBeDisabled();
    await user.type(within(verify).getByRole("textbox", { name: "Verification code" }), "123456");
    await user.click(within(verify).getByRole("button", { name: "Verify" }));
    expect(await screen.findByText("Your email is verified.")).toBeInTheDocument();
    expect(useAuthStore.getState().session?.user.email).toBe("new@example.com");
  });

  it("verifies a phone that was never proven, sending the same number", async () => {
    useAuthStore.setState((state) => ({
      session: state.session && {
        ...state.session,
        user: { ...state.session.user, phone: "+2348031234567", phoneVerified: false },
      },
    }));
    const { user } = renderPage();
    const row = await screen.findByRole("button", { name: /^Phone number/ });
    expect(row).toHaveTextContent("Not verified");
    await user.click(row);
    const dialog = await screen.findByRole("dialog", { name: "Verify your phone number" });
    expect(within(dialog).getByLabelText(/^Phone number/)).toHaveValue("+2348031234567");
    await user.type(within(dialog).getByLabelText(/Your password/), "my-password");
    await user.click(within(dialog).getByRole("button", { name: "Send code" }));

    const verify = await screen.findByRole("dialog", { name: "Verify account" });
    await user.type(within(verify).getByRole("textbox", { name: "Verification code" }), "123456");
    await user.click(within(verify).getByRole("button", { name: "Verify" }));
    expect(await screen.findByText("Your phone number is verified.")).toBeInTheDocument();
    expect(useAuthStore.getState().session?.user.phoneVerified).toBe(true);
  });

  it("refuses a phone another account holds, on the phone field", async () => {
    const { user } = renderPage();
    await user.click(await screen.findByRole("button", { name: /^Phone number/ }));
    const dialog = await screen.findByRole("dialog", { name: /phone number/ });
    await user.type(within(dialog).getByLabelText(/^New phone/), "0803 000 9999");
    await user.type(within(dialog).getByLabelText(/Your password/), "my-password");
    await user.click(within(dialog).getByRole("button", { name: "Send code" }));
    expect(
      await within(dialog).findByText("This phone number cannot be used. Try another one."),
    ).toBeInTheDocument();
  });

  it("asks before logging out", async () => {
    const { user } = renderPage();
    await user.click(await screen.findByRole("button", { name: "Log out" }));
    const dialog = await screen.findByRole("dialog", { name: "Log out?" });
    expect(dialog).toHaveTextContent("You’ll need your HIN and password to log back in");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("deletes the account once the password is in and it's understood", async () => {
    const { user } = renderPage();
    await user.click(await screen.findByRole("button", { name: "Delete account" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete account" });
    expect(within(dialog).getByRole("list", { name: "What happens" })).toHaveTextContent(
      "Your health record stays",
    );
    const remove = within(dialog).getByRole("button", { name: "Delete my account" });
    expect(remove).toBeDisabled();
    const password = within(dialog).getByLabelText(/password to confirm/);
    await user.type(password, "wrong");
    expect(remove).toBeDisabled();
    await user.click(within(dialog).getByRole("checkbox", { name: /can’t be undone/ }));
    expect(remove).toBeEnabled();
    await user.click(remove);
    expect(await within(dialog).findByText("Password is incorrect.")).toBeInTheDocument();
    await user.clear(password);
    await user.type(password, "my-password");
    expect(within(dialog).queryByText("Password is incorrect.")).not.toBeInTheDocument();
    await user.click(remove);
    expect(await screen.findByText("Your account is deleted.")).toBeInTheDocument();
  });

  describe("what deleting the account does to a plan", () => {
    let reads = 0;

    /** Opens "Delete account" with the API answering this about the plan; gives what's listed. */
    async function openDelete(reply: Record<string, unknown> | null, status = 200) {
      reads = 0;
      server.use(
        http.get(`${env.VITE_API_URL}/api/payments/subscription`, () => {
          reads += 1;
          return HttpResponse.json(reply, { status });
        }),
      );
      const { user } = renderPage();
      await user.click(await screen.findByRole("button", { name: "Delete account" }));
      const dialog = await screen.findByRole("dialog", { name: "Delete account" });
      return within(dialog).getByRole("list", { name: "What happens" });
    }
    const plan = (status: string, can_cancel: boolean) => ({
      status,
      plan: { name: "Basic", interval: "monthly", price: 1500, features: [] },
      can_cancel,
      can_resume: !can_cancel,
    });

    it("says it stops, with no refund, when it would renew", async () => {
      const happens = await openDelete(plan("active", true));
      expect(await within(happens).findByText("Your plan stops renewing")).toBeInTheDocument();
      expect(happens).toHaveTextContent("there’s no refund for the time left");
    });

    it("says what would happen to one when it can't be read", async () => {
      // A 4xx isn't retried, so the test needn't wait.
      const happens = await openDelete({ detail: "No." }, 403);
      expect(await within(happens).findByText("Your plan stops renewing")).toBeInTheDocument();
      expect(happens).toHaveTextContent("If you have a paid plan, it ends and isn’t refunded.");
    });

    it.each([
      ["there is none", null],
      ["it has already stopped renewing", plan("non_renewing", false)],
    ])("says nothing when %s", async (_, reply) => {
      const happens = await openDelete(reply);
      await waitFor(() => expect(reads).toBe(1));
      // Long enough for the reply to be drawn, were there anything to draw.
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(happens).not.toHaveTextContent("plan");
      expect(happens).toHaveTextContent("Appointments are cancelled");
    });
  });

  it("says why an account can't be deleted, and keeps it", async () => {
    server.use(
      http.delete(`${env.VITE_API_URL}/api/patients/delete`, () =>
        HttpResponse.json(
          {
            code: "sole_guardian",
            detail:
              "You are the only guardian of a dependant. Contact support to delete your account.",
          },
          { status: 400 },
        ),
      ),
    );
    const { user } = renderPage();
    await user.click(await screen.findByRole("button", { name: "Delete account" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete account" });
    await user.type(within(dialog).getByLabelText(/password to confirm/), "my-password");
    await user.click(within(dialog).getByRole("checkbox", { name: /can’t be undone/ }));
    await user.click(within(dialog).getByRole("button", { name: "Delete my account" }));
    const alert = await within(dialog).findByRole("alert");
    expect(alert).toHaveTextContent("You are the only guardian of a dependant.");
    expect(within(alert).getByRole("link", { name: "Email support" })).toBeInTheDocument();
  });

  it("offers ways to change the picture", async () => {
    const { user } = renderPage();
    await user.click(await screen.findByRole("button", { name: "Change picture" }));
    const dialog = await screen.findByRole("dialog", { name: "Change Picture" });
    expect(within(dialog).getByRole("button", { name: /Take a photo/ })).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: /Remove this Photo/ })).toBeNull();
    // A file that isn't really a picture is refused by the API, said in its words.
    await user.upload(
      within(dialog).getByLabelText("Choose a file"),
      new File(["<svg/>"], "fake.png", { type: "image/png" }),
    );
    expect(await screen.findByText("Upload a JPEG, PNG, WebP or HEIC image.")).toBeInTheDocument();
    await user.upload(
      within(dialog).getByLabelText("Choose a file"),
      new File(["photo"], "me.png", { type: "image/png" }),
    );
    expect(await screen.findByText("Your picture is changed.")).toBeInTheDocument();
  });

  it("refuses a picture type the web can't show before uploading it", async () => {
    const { user } = renderPage();
    await user.click(await screen.findByRole("button", { name: "Change picture" }));
    const dialog = await screen.findByRole("dialog", { name: "Change Picture" });
    fireEvent.change(within(dialog).getByLabelText("Choose a file"), {
      target: { files: [new File(["gif"], "me.gif", { type: "image/gif" })] },
    });
    expect(await screen.findByText("Choose a JPG, PNG or WebP picture.")).toBeInTheDocument();
  });

  it("says when there are no devices or activity", async () => {
    renderPage("security");
    expect(await screen.findByText("No devices to show")).toBeInTheDocument();
    expect(await screen.findByText("No recent activity")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Sign out of all other devices" }),
    ).not.toBeInTheDocument();
  });

  it("chooses when the app auto-locks", async () => {
    const { user } = renderPage("security");
    await user.click(await screen.findByRole("button", { name: /Auto-lock/ }));
    const dialog = await screen.findByRole("dialog", { name: "Auto-lock" });
    expect(within(dialog).getByRole("radio", { name: "After 5 minutes" })).toBeChecked();
    await user.click(within(dialog).getByRole("radio", { name: "After 15 minutes" }));
    await user.click(within(dialog).getByRole("button", { name: "Done" }));
    expect(await screen.findByText("Your sign-in settings are saved.")).toBeInTheDocument();
    expect(pending.saved).toEqual([{ biometrics: false, passkey: false, autoLock: "15m" }]);
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Auto-lock" })).not.toBeInTheDocument(),
    );
  });

  it("signs out a device after asking", async () => {
    pending.devices = demoDevices;
    const { user } = renderPage("security");
    const devices = await screen.findByRole("list", { name: "My devices" });
    expect(devices).toHaveTextContent("Lagos · Active now");
    expect(devices).toHaveTextContent("This device");
    expect(within(devices).queryByRole("button", { name: "Sign out iPhone 17" })).toBeNull();

    await user.click(within(devices).getByRole("button", { name: "Sign out iPad" }));
    const dialog = await screen.findByRole("dialog", { name: "Sign out of iPad?" });
    expect(dialog).toHaveTextContent("need your HIN and password to sign in again");
    expect(dialog).toHaveTextContent("Lagos · Last active 28 Sep 2026");
    await user.click(within(dialog).getByRole("button", { name: "Sign out" }));
    expect(await screen.findByText("iPad is signed out.")).toBeInTheDocument();
    expect(pending.signedOut).toEqual(["dev-ipad"]);
  });

  it("signs out every other device", async () => {
    pending.devices = demoDevices;
    const { user } = renderPage("security");
    await user.click(await screen.findByRole("button", { name: "Sign out of all other devices" }));
    const dialog = await screen.findByRole("dialog", { name: "Sign out other devices?" });
    expect(dialog).toHaveTextContent("You’ll stay signed in on this iPhone 17");
    const list = within(dialog).getByRole("list", { name: "Devices to sign out" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(list).toHaveTextContent("Samsung Galaxy A54");
    await user.click(within(dialog).getByRole("button", { name: "Sign out" }));
    expect(await screen.findByText("Your other devices are signed out.")).toBeInTheDocument();
    expect(pending.signedOutOthers).toBe(1);
  });

  it("secures the account from a new sign-in", async () => {
    pending.devices = demoDevices;
    pending.activity = [newSignIn];
    const { user } = renderPage("security");
    await user.click(await screen.findByRole("button", { name: /New sign-in on iPad/ }));
    const details = await screen.findByRole("dialog", { name: "New sign-in on iPad" });
    expect(details).toHaveTextContent("New");
    expect(details).toHaveTextContent("iPad · iPadOS 26.1");
    expect(details).toHaveTextContent("Lagos, Nigeria (approx.)");
    expect(details).toHaveTextContent("HIN + password");
    expect(details).toHaveTextContent("Was this you?");

    await user.click(within(details).getByRole("button", { name: "No, secure my account" }));
    const confirm = await screen.findByRole("dialog", { name: "Secure your account?" });
    expect(confirm).toHaveTextContent("Sign out the iPad and every other device");
    expect(confirm).toHaveTextContent("Set a new password for your account");
    await user.click(within(confirm).getByRole("button", { name: "Continue" }));

    const password = await screen.findByRole("dialog", { name: "Set a new password" });
    await typePasswords(user, password, "old-password-1");
    await user.click(within(password).getByRole("button", { name: "Secure my account" }));

    // The new password signs out every device, the iPad and this one included.
    expect(
      await screen.findByText("Password changed. Sign in with your new password."),
    ).toBeInTheDocument();
    expect(useAuthStore.getState().session).toBeNull();
  });

  it("says confirming a sign-in isn’t available yet", async () => {
    pending.activity = [newSignIn];
    const { user } = renderPage("security");
    await user.click(await screen.findByRole("button", { name: /New sign-in on iPad/ }));
    const details = await screen.findByRole("dialog", { name: "New sign-in on iPad" });
    await user.click(within(details).getByRole("button", { name: "Yes, it was me" }));
    expect(await screen.findByText(/Confirming a sign-in is coming soon/)).toBeInTheDocument();
  });

  it("builds the notification switches from the account's settings, and saves and resets them", async () => {
    const { user } = renderPage("notifications");
    const push = await screen.findByRole("switch", { name: "Push notifications" });
    expect(push).toBeChecked();
    // Only switches the API has; email and SMS do nothing yet, so they're hidden.
    expect(screen.queryByText("Appointment reminders")).not.toBeInTheDocument();
    expect(screen.queryByText(/SMS|Email/)).not.toBeInTheDocument();
    const results = screen.getByRole("switch", { name: "Diagnostic results available" });
    expect(results).toBeChecked();

    await user.click(results);
    expect(await screen.findByText("Your notification settings are saved.")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Diagnostic results available" })).not.toBeChecked();

    // With Push off, the event switches can't change (nothing would be pushed).
    await user.click(push);
    expect(await screen.findByRole("switch", { name: "Rescheduled appointments" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Reset to defaults" }));
    expect(
      await screen.findByText("Notification settings are back to their defaults."),
    ).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Push notifications" })).toBeChecked();
    expect(screen.getByRole("switch", { name: "Diagnostic results available" })).toBeChecked();
  });

  it("keeps the language choice", async () => {
    const { user } = renderPage("language");
    await user.click(await screen.findByRole("radio", { name: "English (United Kingdom)" }));
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(await screen.findByText("Your language is saved.")).toBeInTheDocument();
    expect(localStorage.getItem("docuhealth.language")).toBe("en-GB");
  });
});
