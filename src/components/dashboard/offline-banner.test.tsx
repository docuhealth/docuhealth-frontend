import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OfflineBanner } from "@/components/dashboard/offline-banner";

function setOnline(online: boolean) {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(online);
  act(() => void window.dispatchEvent(new Event(online ? "online" : "offline")));
}

afterEach(() => vi.restoreAllMocks());

describe("OfflineBanner", () => {
  it("shows while the connection is gone, then says it's back and goes", async () => {
    render(<OfflineBanner />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();

    setOnline(false);
    expect(screen.getByText(/You’re offline/)).toBeInTheDocument();

    setOnline(true);
    expect(screen.getByText("You’re back online.")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("status")).toBeEmptyDOMElement(), {
      timeout: 4000,
    });
  });
});
