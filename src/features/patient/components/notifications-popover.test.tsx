import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type * as Pending from "@/features/patient/api/pending-notifications";
import type { PatientNotification } from "@/features/patient/api/pending-notifications";
import { NotificationsPopover } from "@/features/patient/components/notifications-popover";
import { renderWithRouter } from "@/test/render";
import { notificationTime } from "@/features/patient/lib/notifications";

// Notifications are TODO(api) and empty off the mock dev server, so the demo ones are handed to
// the pending query here. Marking them read isn't faked, so it fails as it would on staging.
const pending = vi.hoisted(() => ({ items: [] as unknown[] }));

vi.mock("@/features/patient/api/pending-notifications", async (importOriginal) => {
  const actual = await importOriginal<typeof Pending>();
  return {
    ...actual,
    notificationsQuery: () => ({
      ...actual.notificationsQuery(),
      queryFn: () => Promise.resolve(pending.items as PatientNotification[]),
    }),
  };
});

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
// 15 minutes ago, unless that's yesterday (just after midnight): then halfway since midnight.
const midnight = new Date();
midnight.setHours(0, 0, 0, 0);
const fifteenAgo = Date.now() - 15 * 60_000;
const labAt = new Date(
  fifteenAgo >= midnight.getTime() ? fifteenAgo : (midnight.getTime() + Date.now()) / 2,
).toISOString();

const demo: PatientNotification[] = [
  {
    id: "n-lab",
    category: "clinical",
    kind: "lab_result",
    title: "New lab result",
    text: "Full Blood Count from ABC Hospital is ready.",
    at: labAt,
    read: false,
  },
  {
    id: "n-bill",
    category: "financial",
    kind: "bill",
    title: "New bill",
    text: "₦25,000 from ABC Hospital",
    at: ago(60 * 24 * 3),
    read: true,
  },
];

const renderPopover = () =>
  renderWithRouter(
    <NotificationsPopover>
      <button type="button">Bell</button>
    </NotificationsPopover>,
  );

beforeEach(() => {
  pending.items = [];
});

describe("Notifications popover", () => {
  it("says when there's nothing new", async () => {
    const { user } = renderPopover();
    await user.click(await screen.findByRole("button", { name: "Bell" }));
    const popover = await screen.findByRole("dialog", { name: "Notifications" });
    expect(await within(popover).findByText("You’re all caught up!")).toBeInTheDocument();
    expect(within(popover).queryByRole("button", { name: "Mark all as read" })).toBeNull();
    expect(within(popover).getByRole("link", { name: "Notification settings" })).toHaveAttribute(
      "href",
      "/patient/settings?tab=notifications",
    );
  });

  it("lists notifications by day and filters them", async () => {
    pending.items = demo;
    const { user } = renderPopover();
    await user.click(await screen.findByRole("button", { name: "Bell" }));
    const popover = await screen.findByRole("dialog", { name: "Notifications" });
    const today = await within(popover).findByRole("region", { name: "Today" });
    expect(today).toHaveTextContent("New lab result");
    expect(today).toHaveTextContent(notificationTime(labAt));
    expect(today).toHaveTextContent("Unread");
    expect(popover).toHaveTextContent("New bill");

    await user.click(within(popover).getByRole("button", { name: "Financial" }));
    expect(popover).not.toHaveTextContent("New lab result");
    await user.click(within(popover).getByRole("button", { name: "Security" }));
    expect(within(popover).getByText("You’re all caught up!")).toBeInTheDocument();

    await user.click(within(popover).getByRole("button", { name: "Mark all as read" }));
    expect(
      await screen.findByText(/Marking notifications read isn’t available yet/),
    ).toBeInTheDocument();
  });
});
