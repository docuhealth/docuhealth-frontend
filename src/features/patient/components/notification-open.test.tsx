import { screen } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { env } from "@/env";
import { NotificationOpen } from "@/features/patient/components/notification-open";
import { server } from "@/mocks/node";
import { renderWithRouter } from "@/test/render";
import { useActiveProfileStore } from "@/stores/active-profile-store";
import { useAuthStore } from "@/stores/auth-store";

const api = (path: string) => `${env.VITE_API_URL}${path}`;

describe("Opening a notification", () => {
  it("marks it read and shows the test result it's about", async () => {
    let marked: string | null = null;
    server.use(
      http.post(api("/api/notifications/:sqid/read"), ({ params }) => {
        marked = String(params.sqid);
        return HttpResponse.json({});
      }),
    );
    renderWithRouter(<NotificationOpen type="lab_result" id="lab-item-fbc" notification="n-lab" />);

    expect(await screen.findByRole("heading", { name: "Full Blood Count" })).toBeInTheDocument();
    expect(screen.getByText("Haemoglobin")).toBeInTheDocument();
    expect(screen.getByText("11.2 g/dL")).toBeInTheDocument();
    expect(screen.getByText("Mild anaemia; otherwise normal.")).toBeInTheDocument();
    expect(marked).toBe("n-lab");
  });

  it("opens Family & proxy on a proxy grant, without switching records", async () => {
    const { router } = renderWithRouter(
      <NotificationOpen type="proxy_grant" id="grant-1" notification="" />,
    );
    await vi.waitFor(() =>
      expect(router.state.location.href).toBe("/patient/family?grant=grant-1"),
    );
    expect(useActiveProfileStore.getState().profile.kind).toBe("self");
  });

  it("opens an allergy or a condition a doctor updated on its page", async () => {
    const { router } = renderWithRouter(
      <NotificationOpen type="allergy" id="allergy-peanuts" notification="" />,
    );
    await vi.waitFor(() =>
      expect(router.state.location.href).toBe("/patient/health/allergies/allergy-peanuts"),
    );
    const condition = renderWithRouter(
      <NotificationOpen type="condition" id="condition-malaria" notification="" />,
    );
    await vi.waitFor(() =>
      expect(condition.router.state.location.href).toBe(
        "/patient/health/conditions/condition-malaria",
      ),
    );
  });

  it("shows a blood group recording and whether a doctor confirmed it", async () => {
    renderWithRouter(<NotificationOpen type="blood_group" id="bg-2" notification="" />);
    expect(await screen.findByRole("heading", { name: "Blood group: O+" })).toBeInTheDocument();
    expect(screen.getByText("Confirmed")).toBeInTheDocument();
  });

  it("says a result is pending until a doctor accepts it", async () => {
    renderWithRouter(<NotificationOpen type="lab_result" id="lab-item-waiting" notification="" />);
    expect(await screen.findByRole("heading", { name: "Lipid Profile" })).toBeInTheDocument();
    expect(screen.getByText("Result pending")).toBeInTheDocument();
    expect(
      screen.getByText("Your result shows here once your doctor has reviewed it."),
    ).toBeInTheDocument();
  });

  it("shows a consultation note with the notes added to it", async () => {
    renderWithRouter(<NotificationOpen type="soap_note" id="soap-note-1" notification="" />);
    expect(await screen.findByText("Tension headache")).toBeInTheDocument();
    expect(screen.getByText("Blood pressure normal on recheck.")).toBeInTheDocument();
  });

  it("says when a record can't be opened (the API answers 404)", async () => {
    renderWithRouter(<NotificationOpen type="scan_result" id="someone-else" notification="" />);
    expect(await screen.findByText("You can’t open this record")).toBeInTheDocument();
  });

  describe("about a dependant", () => {
    afterEach(() => useActiveProfileStore.getState().reset());

    it("switches to their record and opens it with their HIN", async () => {
      useAuthStore.getState().setSession({
        accountType: "patient",
        actingAs: [{ as: "self" }],
        user: { id: "me", name: "Chinonso Okafor", email: "c@example.com", role: "patient" },
      });
      let sent: string | null = null;
      server.events.on("request:start", ({ request }) => {
        if (request.url.includes("/test-order-items/mine/")) {
          sent = request.headers.get("X-Acting-For");
        }
      });
      renderWithRouter(
        <NotificationOpen type="lab_result" id="lab-item-dami" notification="n-dami-lab" />,
      );
      expect(await screen.findByRole("heading", { name: "Malaria Parasite" })).toBeInTheDocument();
      expect(sent).toBe("55120934");
      expect(useActiveProfileStore.getState().profile).toEqual({
        kind: "dependant",
        hin: "55120934",
      });
      server.events.removeAllListeners();
    });
  });
});
