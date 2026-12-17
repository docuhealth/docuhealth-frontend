import { create } from "zustand";
import { useAuthStore } from "@/stores/auth-store";

/**
 * Whose record a patient is looking at: their own, a dependant's (by HIN) or, as a proxy, the
 * person whose grant they hold (by the grant's id, with that person's HIN, which the API's
 * `X-Acting-For` header carries).
 */
export type ActiveProfile =
  | { kind: "self" }
  | { kind: "dependant"; hin: string }
  | { kind: "proxy"; grantId: string; hin: string };

const SELF: ActiveProfile = { kind: "self" };

// Kept for reloads within this tab only (never localStorage: the next person on a shared
// computer starts on their own record). Not a credential.
const STORAGE_KEY = "docuhealth.active-profile";

type Saved = { owner: string; profile: ActiveProfile };

function isProfile(value: unknown): value is ActiveProfile {
  if (!value || typeof value !== "object") return false;
  const profile = value as Record<string, unknown>;
  return (
    profile.kind === "self" ||
    (profile.kind === "dependant" && typeof profile.hin === "string") ||
    (profile.kind === "proxy" &&
      typeof profile.grantId === "string" &&
      typeof profile.hin === "string")
  );
}

function load(): Saved | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null") as unknown;
    if (!saved || typeof saved !== "object") return null;
    const { owner, profile } = saved as Record<string, unknown>;
    return typeof owner === "string" && isProfile(profile) ? { owner, profile } : null;
  } catch {
    return null;
  }
}

function save(saved: Saved | null) {
  try {
    if (saved) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Private window or storage blocked: the choice lasts until the page reloads.
  }
}

type ActiveProfileState = {
  /** The signed-in user the choice belongs to; anyone else sees their own record. */
  owner: string | null;
  profile: ActiveProfile;
  /** View `profile` as `owner` (the signed-in user's id). */
  switchTo: (owner: string, profile: ActiveProfile) => void;
  /** Back to the signed-in patient's own record, e.g. on logout. */
  reset: () => void;
};

const initial = load();

export const useActiveProfileStore = create<ActiveProfileState>()((set) => ({
  owner: initial?.owner ?? null,
  profile: initial?.profile ?? SELF,
  switchTo: (owner, profile) => {
    if (profile.kind === "self") {
      save(null);
      set({ owner: null, profile: SELF });
      return;
    }
    save({ owner, profile });
    set({ owner, profile });
  },
  reset: () => {
    save(null);
    set({ owner: null, profile: SELF });
  },
}));

/** Back to the signed-in patient's own record (logout calls this). */
export const resetActiveProfile = () => useActiveProfileStore.getState().reset();

// However the session ends (logout, or an expired session the refresh can't renew), the next
// sign-in starts on the signed-in patient's own record.
useAuthStore.subscribe((state, previous) => {
  if (previous.session && !state.session) resetActiveProfile();
});
