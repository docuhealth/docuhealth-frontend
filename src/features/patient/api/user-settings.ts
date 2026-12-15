import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { request } from "@/lib/api";

// The signed-in person's own settings (`/api/auth/settings`), of which the patient's notification
// switches are part (notifications handoff, section 4). The screen is built from this list, not a
// fixed set of rows: a key the backend doesn't send has no switch.

const settingSchema = z.object({
  key: z.string(),
  /** What applies now: their choice, or the default. */
  value: z.unknown(),
  default: z.unknown(),
  allowed_values: z.array(z.unknown()),
  /** False while it follows the default. */
  is_set: z.boolean(),
});
export type UserSetting = z.output<typeof settingSchema>;

const settingsListSchema = z.array(settingSchema);

const settingsKey = ["patient", "user-settings"] as const;

/** Every setting this account has, sorted by key. */
export const userSettingsQuery = () =>
  queryOptions({
    queryKey: settingsKey,
    queryFn: () => request(settingsListSchema, { url: "/api/auth/settings" }),
  });

/**
 * Change one or several settings: all or nothing (an unknown key or a value it doesn't allow is a
 * 400 naming it, and nothing is saved). Values are sent as they are: `true`/`false`, never 1/0.
 */
export function useUpdateSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (settings: Record<string, unknown>) =>
      request(settingsListSchema, {
        method: "PATCH",
        url: "/api/auth/settings/update",
        data: { settings },
      }),
    onSuccess: (list) => queryClient.setQueryData(settingsKey, list),
  });
}

/** Back to the defaults, for one app's settings (e.g. `notifications`) or all. */
export function useResetSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (app?: string) =>
      request(settingsListSchema, {
        method: "POST",
        url: "/api/auth/settings/reset",
        data: app ? { app } : {},
      }),
    onSuccess: (list) => queryClient.setQueryData(settingsKey, list),
  });
}
