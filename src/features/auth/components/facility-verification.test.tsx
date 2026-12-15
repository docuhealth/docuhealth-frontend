import { screen } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { env } from "@/env";
import { FacilityVerification } from "@/features/auth/components/facility-verification";
import { saveProgress } from "@/features/auth/lib/facility-verification-progress";
import { server } from "@/mocks/node";
import { renderWithRouter } from "@/test/render";

const api = (path: string) => `${env.VITE_API_URL}${path}`;

/** The API refusing to confirm the email again, as staging words it. */
const refuse = (stage: string) => {
  let calls = 0;
  server.use(
    http.post(api("/api/auth/facility-applications/verify-email"), () => {
      calls += 1;
      return HttpResponse.json(
        {
          status: "error",
          message: `This application is ${stage}, not submitted.`,
          error: { type: "validation_error", errors: {} },
        },
        { status: 400 },
      );
    }),
  );
  return () => calls;
};

const renderPage = () =>
  renderWithRouter(<FacilityVerification token="token-1" application="app-1" />);

beforeEach(() => sessionStorage.clear());

describe("Facility verification after a refresh", () => {
  it("carries on with the admin's details when the email was confirmed before", async () => {
    refuse("email_verified");
    renderPage();
    expect(await screen.findByText("Admin Details")).toBeInTheDocument();
    expect(screen.queryByText("Verification failed")).toBeNull();
  });

  it("goes back to the step it was on, without confirming the email again", async () => {
    const calls = refuse("email_verified");
    saveProgress("app-1", {
      appInfo: {
        sqid: "app-1",
        facility_type: "hospital",
        name: "ABC Hospital",
        official_email: "info@abc.test",
        status: "email_verified",
      },
      step: "documents",
    });
    renderPage();
    expect(await screen.findByText("Address & documents")).toBeInTheDocument();
    expect(calls()).toBe(0);
  });

  it("says an application already sent in is being reviewed", async () => {
    refuse("in_review");
    renderPage();
    expect(await screen.findByText("Already submitted")).toBeInTheDocument();
  });

  it("still says a broken link has failed", async () => {
    server.use(
      http.post(api("/api/auth/facility-applications/verify-email"), () =>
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
