import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PushState } from "@/features/patient/lib/push";
import { PushPromptCard } from "@/features/patient/components/push-prompt-card";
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
  localStorage.clear();
});

describe("Turn on notifications (patient home)", () => {
  it("turns notifications on, then goes away", async () => {
    const { user } = renderWithRouter(<PushPromptCard />);
    expect(
      await screen.findByText("Get notified about results and appointments"),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Turn on" }));
    expect(push.enabled).toBe(1);
    expect(screen.queryByText("Get notified about results and appointments")).toBeNull();
  });

  it("stays away after Not now", async () => {
    const { user, unmount } = renderWithRouter(<PushPromptCard />);
    await user.click(await screen.findByRole("button", { name: "Not now" }));
    expect(screen.queryByText("Get notified about results and appointments")).toBeNull();
    unmount();

    renderWithRouter(<PushPromptCard />);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText("Get notified about results and appointments")).toBeNull();
  });

  it("shows an iPhone how to add DocuHealth to the home screen", async () => {
    push.state = "install";
    const { user } = renderWithRouter(<PushPromptCard />);
    await user.click(await screen.findByRole("button", { name: "Show me how" }));
    const dialog = await screen.findByRole("dialog", { name: "Get notifications on your iPhone" });
    expect(dialog).toHaveTextContent("Add to Home Screen");
    expect(screen.queryByRole("button", { name: "Turn on" })).toBeNull();
  });

  it("isn't shown once notifications are on or blocked", async () => {
    push.state = "on";
    renderWithRouter(<PushPromptCard />);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText("Get notified about results and appointments")).toBeNull();
  });
});
