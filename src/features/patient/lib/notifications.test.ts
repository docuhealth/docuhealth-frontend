import { describe, expect, it } from "vitest";
import type { PatientNotification } from "@/features/patient/api/pending-notifications";
import {
  groupNotifications,
  notificationTime,
  unreadCount,
} from "@/features/patient/lib/notifications";

const now = new Date("2026-11-26T12:00:00");

const item = (id: string, at: string, read = true): PatientNotification => ({
  id,
  category: "clinical",
  kind: "lab_result",
  title: id,
  text: "",
  at,
  read,
});

describe("notifications", () => {
  it("says how long ago", () => {
    expect(notificationTime("2026-11-26T11:45:00", now)).toBe("15 min");
    expect(notificationTime("2026-11-26T10:30:00", now)).toBe("1 hr");
    expect(notificationTime("2026-11-26T11:59:40", now)).toBe("now");
    expect(notificationTime("2026-10-12T09:00:00", now)).toBe("12 Oct");
  });

  it("groups by day, newest first", () => {
    const groups = groupNotifications(
      [
        item("old", "2026-11-20T09:00:00"),
        item("yesterday", "2026-11-25T09:00:00"),
        item("earlier", "2026-11-26T08:00:00"),
        item("latest", "2026-11-26T11:00:00"),
      ],
      now,
    );
    expect(groups.map((group) => [group.label, group.items.map((each) => each.id)])).toEqual([
      ["Today", ["latest", "earlier"]],
      ["Yesterday", ["yesterday"]],
      ["20 Nov 2026", ["old"]],
    ]);
  });

  it("counts unread", () => {
    expect(unreadCount([item("a", "", false), item("b", ""), item("c", "", false)])).toBe(2);
  });
});
