import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { z } from "zod";
import { request } from "@/lib/api";
import { runBeforeLogOut } from "@/lib/before-log-out";
import { clearAllDrafts } from "@/lib/form-drafts";
import { resetActiveProfile } from "@/stores/active-profile-store";
import { isDocuHealthAdmin, useAuthStore } from "@/stores/auth-store";

/** Said on the login page after a password change, which signs the account out everywhere. */
export const PASSWORD_CHANGED = "Password changed. Sign in with your new password.";

/**
 * Ends the session, revokes the refresh cookie, drops cached data and goes to the appropriate
 * login. `notice` is said there, e.g. why they were signed out.
 */
export function useLogOut() {
  const navigate = useNavigate();
  const router = useRouter();
  const queryClient = useQueryClient();

  return async (notice?: string) => {
    const { session } = useAuthStore.getState();
    // DocuHealth's admins and support people both use the desk; each stays on the site they're on.
    const onDesk = router.state.location.pathname.startsWith("/support");
    // While the session still works (e.g. stop this browser's push notifications).
    await runBeforeLogOut();
    await request(z.unknown(), { method: "POST", url: "/api/auth/logout" }).catch(() => undefined);
    useAuthStore.getState().clearSession();
    // The next person signs in to their own record, not a dependant's or proxy's.
    resetActiveProfile();
    // The next person on this computer must never see this one's unsent input.
    clearAllDrafts();
    await navigate({
      to: onDesk
        ? "/support/login"
        : isDocuHealthAdmin(session)
          ? "/admin/login"
          : session?.accountType === "patient"
            ? "/login"
            : "/hospital/login",
    });
    queryClient.clear();
    if (notice) toast.success(notice);
  };
}
