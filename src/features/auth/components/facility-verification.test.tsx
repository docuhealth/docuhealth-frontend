import { screen } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { env } from "@/env";
import { FacilityVerification } from "@/features/auth/components/facility-verification";
import { saveProgress } from "@/features/auth/lib/facility-verification-progress";
import { server } from "@/mocks/node";
import { renderWithRouter } from "@/test/render";

const url = `${env.VITE_API_URL}/api/auth/facility-applications/verify-email`;

/** The API's answer each time the link is opened (PR 300). */
const answer = (status: string, parts: object[] = []) => {
  let calls = 0;
  server.use(
    http.post(url, () => {
      calls += 1;
      return HttpResponse.json({
        status: "success",
        data: {
          sqid: "app-1",
          facility_type: "hospital",
          name: "ABC Hospital",
          official_email: "info@abc.test",
          status,
          parts,
        },
      });
    }),
  );
  return () => calls;
};

const renderPage = () =>
  renderWithRouter(<FacilityVerification token="token-1" application="app-1" />);

beforeEach(() => sessionStorage.clear());

describe("Facility verification each time the email link opens", () => {
  it("asks for the admin's details when none are confirmed yet", async () => {
    answer("email_verified", [
      { facility_type: "hospital", email: "ada@abc.test", email_verified: false },
    ]);
    renderPage();
    expect(await screen.findByText("Admin Details")).toBeInTheDocument();
  });

  it("goes on to the documents when the admin was confirmed on another device", async () => {
    answer("email_verified", [
      { facility_type: "hospital", email: "ada@abc.test", email_verified: true },
    ]);
    renderPage();
    expect(await screen.findByText("Address & documents")).toBeInTheDocument();
  });

  it("goes back to the step it was on after a refresh, asking the API again", async () => {
    const calls = answer("email_verified");
    saveProgress("app-1", { step: "documents" });
    renderPage();
    expect(await screen.findByText("Address & documents")).toBeInTheDocument();
    expect(calls()).toBe(1);
  });

  it.each([
    ["in_review", "Waiting for review"],
    ["approved", "Application approved"],
    ["rejected", "Application not approved"],
  ])("shows where an application that's %s is, whatever this tab kept", async (status, title) => {
    answer(status);
    saveProgress("app-1", { step: "documents" });
    renderPage();
    expect(await screen.findByText(title)).toBeInTheDocument();
    expect(screen.getByText("ABC Hospital")).toBeInTheDocument();
    expect(screen.queryByText("Address & documents")).toBeNull();
  });

  it("still says a broken link has failed", async () => {
    server.use(
      http.post(url, () =>
        HttpResponse.json(
          { status: "error", message: "This link is invalid or has expired.", error: {} },
          { status: 400 },
        ),
      ),
    );
    renderPage();
    expect(await screen.findByText("Verification failed")).toBeInTheDocument();
    expect(screen.getByText("This link is invalid or has expired.")).toBeInTheDocument();
  });
});
