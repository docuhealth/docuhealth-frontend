import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PushMessage } from "@/features/patient/lib/push";
import { PushListener } from "@/features/patient/components/push-listener";
import { runBeforeLogOut } from "@/lib/before-log-out";
import { renderWithRouter } from "@/test/render";

// Firebase isn't reachable in tests: the push helpers are stand-ins that record their calls.
const push = vi.hoisted(() => ({
  onPush: null as ((message: PushMessage) => void) | null,
  synced: 0,
  forgotten: 0,
}));

vi.mock("@/features/patient/lib/push", () => ({
  syncPushDevice: () => {
    push.synced += 1;
    return Promise.resolve(true);
  },
  forgetPushDevice: () => {
    push.forgotten += 1;
    return Promise.resolve();
  },
  listenForPushes: (onPush: (message: PushMessage) => void) => {
    push.onPush = onPush;
    return Promise.resolve(() => undefined);
  },
}));

describe("Push notifications while the app is open", () => {
  it("registers the browser, shows a push once even if it comes twice, and forgets it on log-out", async () => {
    renderWithRouter(<PushListener />);
    await vi.waitFor(() => expect(push.onPush).not.toBeNull());
    expect(push.synced).toBe(1);

    const message = {
      title: "A new diagnostic result is available",
      type: "lab_result",
      id: "item-1",
      notificationId: "n-1",
    };
    push.onPush?.(message);
    push.onPush?.(message);
    expect(await screen.findAllByText("A new diagnostic result is available")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "View" })).toBeInTheDocument();

    await runBeforeLogOut();
    expect(push.forgotten).toBe(1);
  });
});
