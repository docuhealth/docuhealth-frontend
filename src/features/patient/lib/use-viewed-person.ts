import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { dependantsQuery, heldProxiesQuery } from "@/features/patient/api/family";
import { resolveProfile, type ViewedState } from "@/features/patient/lib/profiles";
import { type ActiveProfile, useActiveProfileStore } from "@/stores/active-profile-store";
import { useAuthStore } from "@/stores/auth-store";

const SELF: ActiveProfile = { kind: "self" };

/** The profile the signed-in patient chose to view; another user's choice doesn't count. */
export function useActiveProfile() {
  const userId = useAuthStore((state) => state.session?.user.id);
  const owner = useActiveProfileStore((state) => state.owner);
  const profile = useActiveProfileStore((state) => state.profile);
  return userId && owner === userId ? profile : SELF;
}

/**
 * Whose record is showing: "self", "loading" while the dependant or grant is looked up, or the
 * person. When they're no longer linked (or the grant has ended), it goes back to "self".
 */
export function useViewedPerson(): ViewedState {
  const profile = useActiveProfile();
  const reset = useActiveProfileStore((state) => state.reset);
  const dependants = useQuery({ ...dependantsQuery(), enabled: profile.kind === "dependant" });
  const held = useQuery({ ...heldProxiesQuery(), enabled: profile.kind === "proxy" });
  const [now] = useState(() => new Date());
  // A list that failed to load counts as empty: nobody is shown under a name we can't confirm.
  const state = resolveProfile(
    profile,
    dependants.data ?? (dependants.isError ? [] : undefined),
    held.data ?? (held.isError ? [] : undefined),
    now,
  );
  const gone = profile.kind !== "self" && state === "self";
  useEffect(() => {
    if (gone) reset();
  }, [gone, reset]);
  return state;
}
