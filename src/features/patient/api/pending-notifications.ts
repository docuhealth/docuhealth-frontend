import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { env } from "@/env";
import { request } from "@/lib/api";
import { NotAvailableYetError } from "@/lib/not-available";

// TODO(api): docs/api/openapi.json has no notifications for patients (no list, no read state), so
// the top bar's notifications come from here. On the mock dev server (`npm run dev`) they come
// from src/mocks/patient-notifications.ts and marking them read works there; on staging and live
// the list is empty ("You're all caught up!") and marking read fails with "… isn't available
// yet". When the endpoints land, point these at the real paths.

const PENDING = "/api/pending/patient/notifications";

const mocked = () => import.meta.env.DEV && env.VITE_ENABLE_MOCKS;

/** The mock server's demo data in dev; `empty` everywhere else. */
function pendingRequest<T extends z.ZodType>(schema: T, path: string, empty: z.output<T>) {
  if (!mocked()) return Promise.resolve(empty);
  return request(schema, { url: `${PENDING}${path}` });
}

/** An action on the mock server in dev; everywhere else it fails, saying `what` can't be done yet. */
function pendingAction<T extends z.ZodType>(schema: T, what: string, path: string, data: unknown) {
  if (!mocked()) return Promise.reject(new NotAvailableYetError(what));
  return request(schema, { method: "POST", url: `${PENDING}${path}`, data });
}

const notificationKeys = { all: ["patient", "pending", "notifications"] as const };

export const notificationCategories = [
  "clinical",
  "appointments",
  "financial",
  "security",
] as const;
export type NotificationCategory = (typeof notificationCategories)[number];

const notificationSchema = z.object({
  id: z.string(),
  category: z.enum(notificationCategories),
  /** What it's about, which picks its icon and where it opens. */
  kind: z.enum(["lab_result", "scan_report", "sign_in", "appointment", "bill", "record_shared"]),
  /** "New lab result". */
  title: z.string(),
  /** "Full Blood Count from ABC Hospital is ready." */
  text: z.string(),
  at: z.string(),
  read: z.boolean(),
});
export type PatientNotification = z.output<typeof notificationSchema>;

/** The patient's notifications, newest first. */
export const notificationsQuery = () =>
  queryOptions({
    queryKey: notificationKeys.all,
    queryFn: () => pendingRequest(z.array(notificationSchema), "", []),
  });

/** Mark one notification read. */
export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      pendingAction(
        z.unknown(),
        "Marking a notification read",
        `/${encodeURIComponent(id)}/read`,
        {},
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}

/** "Mark all as read". */
export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => pendingAction(z.unknown(), "Marking notifications read", "/read-all", {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}
