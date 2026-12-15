import { screen, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { env } from "@/env";
import { NotificationsPopover } from "@/features/patient/components/notifications-popover";
import { notificationTime } from "@/features/patient/lib/notifications";
import { server } from "@/mocks/node";
import { renderWithRouter } from "@/test/render";

const api = (path: string) => `${env.VITE_API_URL}${path}`;

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
// 15 minutes ago, unless that's yesterday (just after midnight): then halfway since midnight.
const midnight = new Date();
midnight.setHours(0, 0, 0, 0);
const fifteenAgo = Date.now() - 15 * 60_000;
const labAt = new Date(
  fifteenAgo >= midnight.getTime() ? fifteenAgo : (midnight.getTime() + Date.now()) / 2,
).toISOString();

/** `NotificationRead` rows, as the API sends them. */
const rows = [
  {
    sqid: "n-lab",
    event: "lab_result_ready",
    category: "clinical",
    title: "Test result available",
    body: "Ada Obi: Your Full Blood Count result from ABC Hospital is available.",
    target_type: "lab_result",
    target_id: "item-1",
    patient_hin: "1234567890123",
    created_at: labAt,
    read_at: null,
  },
  {
    sqid: "n-pay",
    event: "payment_failed",
    category: "financial",
    title: "Payment failed",
    body: "Ada Obi: Your payment for the Family plan failed.",
    target_type: "billing",
    target_id: "",
    patient_hin: "1234567890123",
    created_at: ago(60 * 24 * 3),
    read_at: ago(60 * 24 * 3),
  },
];

/** The inbox and its count from `list`, filtered by category as the API does. */
function serve(list: typeof rows) {
  let current = list.map((row) => ({ ...row }));
  server.use(
    http.get(api("/api/notifications"), ({ request }) => {
      const category = new URL(request.url).searchParams.get("category");
      const results = current.filter((row) => !category || row.category === category);
      return HttpResponse.json({ count: results.length, next: null, previous: null, results });
    }),
    http.get(api("/api/notifications/unread-count"), () =>
      HttpResponse.json({ unread: current.filter((row) => !row.read_at).length }),
    ),
    http.post(api("/api/notifications/read-all"), () => {
      current = current.map((row) => ({
        ...row,
        read_at: row.read_at ?? new Date().toISOString(),
      }));
      return new HttpResponse(null, { status: 204 });
    }),
  );
}

const renderPopover = () =>
  renderWithRouter(
    <NotificationsPopover>
      <button type="button">Bell</button>
    </NotificationsPopover>,
  );

describe("Notifications popover", () => {
  it("says when there's nothing new", async () => {
    serve([]);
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

  it("lists notifications by day, filters them by category, and marks them all read", async () => {
    serve(rows);
    const { user } = renderPopover();
    await user.click(await screen.findByRole("button", { name: "Bell" }));
    const popover = await screen.findByRole("dialog", { name: "Notifications" });
    const today = await within(popover).findByRole("region", { name: "Today" });
    expect(today).toHaveTextContent("Test result available");
    expect(today).toHaveTextContent("Ada Obi: Your Full Blood Count");
    expect(today).toHaveTextContent(notificationTime(labAt));
    expect(today).toHaveTextContent("Unread");
    expect(popover).toHaveTextContent("Payment failed");
    // Security has no events yet, so it isn't offered.
    expect(within(popover).queryByRole("button", { name: "Security" })).toBeNull();

    await user.click(within(popover).getByRole("button", { name: "Financial" }));
    expect(await within(popover).findByText("Payment failed")).toBeInTheDocument();
    expect(popover).not.toHaveTextContent("Test result available");

    await user.click(within(popover).getByRole("button", { name: "Mark all as read" }));
    expect(await within(popover).findByRole("button", { name: "Financial" })).toBeInTheDocument();
    await screen.findByRole("dialog", { name: "Notifications" });
    expect(within(popover).queryByRole("button", { name: "Mark all as read" })).toBeNull();
  });
});
