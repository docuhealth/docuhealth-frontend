import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PushState } from "@/features/patient/lib/push";
import { PushBrowserRow } from "@/features/patient/components/push-browser-row";
import { renderWithRouter } from "@/test/render";

// Firebase isn't reachable in tests: the browser's state is set here, and turning on is recorded.
const push = vi.hoisted(() => ({ state: "ask" as PushState, enabled: 0 }));

vi.mock("@/features/patient/lib/push", () => ({
  pushConfigured: true,
  pushState: () => Promise.resolve(push.state),
  enablePush: () => {
    push.enabled += 1;
    return Promise.resolve("on");
  },
}));

beforeEach(() => {
  push.state = "ask";
  push.enabled = 0;
});

describe("This browser (push notifications)", () => {
  it("turns notifications on only when asked", async () => {
    const { user } = renderWithRouter(<PushBrowserRow />);
    await user.click(await screen.findByRole("button", { name: "Turn on" }));
    expect(push.enabled).toBe(1);
    expect(
      await screen.findByText("Notifications are on for this browser.", { selector: "p" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Turn on" })).toBeNull();
  });

  it("shows an iPhone in a browser tab how to add DocuHealth to the home screen", async () => {
    push.state = "install";
    renderWithRouter(<PushBrowserRow />);
    expect(await screen.findByText(/once DocuHealth is on your home screen/)).toBeInTheDocument();
    const steps = screen.getByText("Add to Home Screen").closest("ol");
    expect(steps?.querySelectorAll("li")).toHaveLength(3);
    expect(screen.queryByRole("button", { name: "Turn on" })).toBeNull();
  });
});
