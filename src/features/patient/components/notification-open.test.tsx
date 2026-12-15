import { screen } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { env } from "@/env";
import { NotificationOpen } from "@/features/patient/components/notification-open";
import { server } from "@/mocks/node";
import { renderWithRouter } from "@/test/render";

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

  it("shows a consultation note with the notes added to it", async () => {
    renderWithRouter(<NotificationOpen type="soap_note" id="soap-note-1" notification="" />);
    expect(await screen.findByText("Tension headache")).toBeInTheDocument();
    expect(screen.getByText("Blood pressure normal on recheck.")).toBeInTheDocument();
  });

  it("tells a proxy the record can't be opened (the API answers 404)", async () => {
    renderWithRouter(<NotificationOpen type="scan_result" id="someone-else" notification="" />);
    expect(await screen.findByText("This record can't be opened here")).toBeInTheDocument();
  });
});
