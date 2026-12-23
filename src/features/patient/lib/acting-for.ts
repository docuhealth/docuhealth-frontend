import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useActiveProfileStore } from "@/stores/active-profile-store";
import { useAuthStore } from "@/stores/auth-store";

// Acting for another patient (15 Dec handoff, backend PR 108): a patient's calls about a
// dependant's record, or the record of someone whose proxy they are, carry that person's HIN in
// an `X-Acting-For` header. Without it the API answers about the signed-in patient. The backend
// checks the link and the proxy's powers on every call: a HIN with no link is a 404, a proxy
// without the power a 403.

/** The HIN of whoever's record the signed-in patient chose to view; null for their own. */
function actingForHin(): string | null {
  const userId = useAuthStore.getState().session?.user.id;
  const { owner, profile } = useActiveProfileStore.getState();
  if (!userId || owner !== userId || profile.kind === "self") return null;
  return profile.hin;
}

/**
 * The header for a call about `hin`'s record: the person being viewed by default. None for the
 * signed-in patient's own record, so a call made for them is the same as before.
 */
export function actingHeaders(hin: string | null = actingForHin()) {
  return hin ? { "X-Acting-For": hin } : undefined;
}

/**
 * The cached record reads the header changes: visits, appointments, medicines, vitals, check-ins,
 * visit numbers and the dashboard. Account data (notifications, family, settings, the hospitals
 * to book at) is the signed-in patient's whoever is viewed, and stays.
 */
const RECORD_KEYS = new Set([
  "visits",
  "appointments",
  "drugs",
  "vitals",
  "check-ins",
  "visit-metrics",
  "dashboard",
  // Allergies, blood group, genotype, conditions, documents, care plans (api/health-records.ts).
  "health",
  // Chats and the New message picker (features/messaging): each patient's own.
  "messages",
  // Reports about the record (api/support-tickets.ts).
  "support-tickets",
]);

/** Drop every record read, so the next person's never shows the last one's. */
function resetRecords(queryClient: QueryClient) {
  return queryClient.resetQueries({
    predicate: ({ queryKey }) => queryKey[0] === "patient" && RECORD_KEYS.has(String(queryKey[1])),
  });
}

/**
 * Whenever the person being viewed changes (the menu, the banner, a grant that ended, logout),
 * the record reads are dropped at once, before anything renders with the new name, and any
 * still on their way are cancelled.
 */
export function useResetRecordsOnSwitch() {
  const queryClient = useQueryClient();
  useEffect(() => {
    let last = actingForHin();
    const check = () => {
      const now = actingForHin();
      if (now === last) return;
      last = now;
      void resetRecords(queryClient);
    };
    const stopProfile = useActiveProfileStore.subscribe(check);
    const stopAuth = useAuthStore.subscribe(check);
    return () => {
      stopProfile();
      stopAuth();
    };
  }, [queryClient]);
}
