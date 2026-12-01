import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { request } from "@/lib/api";
import { clearAllDrafts } from "@/lib/form-drafts";
import { resetActiveProfile } from "@/stores/active-profile-store";
import { isDocuHealthAdmin, useAuthStore } from "@/stores/auth-store";

/** Ends the session, revokes the refresh cookie, drops cached data and goes to the appropriate login. */
export function useLogOut() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  return async () => {
    const { session } = useAuthStore.getState();
    await request(z.unknown(), { method: "POST", url: "/api/auth/logout" }).catch(() => undefined);
    useAuthStore.getState().clearSession();
    // The next person signs in to their own record, not a dependant's or proxy's.
    resetActiveProfile();
    // The next person on this computer must never see this one's unsent input.
    clearAllDrafts();
    await navigate({
      to: isDocuHealthAdmin(session)
        ? "/admin/login"
        : session?.accountType === "patient"
          ? "/login"
          : "/hospital/login",
    });
    queryClient.clear();
  };
}
