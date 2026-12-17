import { useNavigate } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { PatientHeadingProvider } from "@/features/patient/components/page-heading";
import { PatientSidebar } from "@/features/patient/components/patient-sidebar";
import { PatientTopBar } from "@/features/patient/components/patient-top-bar";
import { ProfileBanner } from "@/features/patient/components/profile-banner";
import { ProfilePageGuard } from "@/features/patient/components/profile-page-guard";
import { PushListener } from "@/features/patient/components/push-listener";
import { useResetRecordsOnSwitch } from "@/features/patient/lib/acting-for";
import { isOther } from "@/features/patient/lib/profiles";
import { usePatient } from "@/features/patient/lib/use-patient";
import { useActiveProfile, useViewedPerson } from "@/features/patient/lib/use-viewed-person";
import { type ActiveProfile, useActiveProfileStore } from "@/stores/active-profile-store";
import { useAuthStore } from "@/stores/auth-store";

/**
 * The patient's dashboard around the page at `pathname`: sidebar, top bar (with "Whose
 * record?"), the banner while they view someone else's record, and the page, or what it says
 * when it can't show that person's record.
 */
export function PatientShell({ pathname, children }: { pathname: string; children: ReactNode }) {
  const { name, hin } = usePatient();
  const userId = useAuthStore((state) => state.session?.user.id);
  const switchTo = useActiveProfileStore((state) => state.switchTo);
  const current = useActiveProfile();
  const viewed = useViewedPerson();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  useResetRecordsOnSwitch();

  // Each switch starts on that person's home page.
  const switchProfile = (profile: ActiveProfile) => {
    if (userId) switchTo(userId, profile);
    void navigate({ to: "/patient" });
  };

  return (
    <SidebarProvider>
      <PushListener />
      <PatientSidebar />
      <SidebarInset className="min-w-0 bg-background">
        <PatientHeadingProvider
          render={(heading) => (
            <PatientTopBar
              heading={heading}
              name={name}
              hin={hin}
              viewed={viewed}
              current={current}
              menuOpen={menuOpen}
              onMenuOpenChange={setMenuOpen}
              onSwitch={switchProfile}
            />
          )}
        >
          <div className="flex-1 p-4 sm:p-6">
            {isOther(viewed) && (
              <div className="mb-6">
                <ProfileBanner
                  person={viewed}
                  onSwitchBack={() => switchProfile({ kind: "self" })}
                  onSwitchAccounts={() => setMenuOpen(true)}
                />
              </div>
            )}
            <ProfilePageGuard viewed={viewed} pathname={pathname}>
              {children}
            </ProfilePageGuard>
          </div>
        </PatientHeadingProvider>
      </SidebarInset>
    </SidebarProvider>
  );
}
