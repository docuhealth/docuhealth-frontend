import { useQuery } from "@tanstack/react-query";
import { Navigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { CardSkeleton } from "@/components/dashboard/skeletons";
import { dependantsQuery, heldProxiesQuery } from "@/features/patient/api/family";
import {
  isRecordTarget,
  type NotificationTarget,
  notificationTargets,
  useMarkNotificationRead,
} from "@/features/patient/api/notifications";
import { NotificationRecordPage } from "@/features/patient/components/notification-record-page";
import { type ActiveProfile, useActiveProfileStore } from "@/stores/active-profile-store";
import { useAuthStore } from "@/stores/auth-store";

/**
 * Where a notification leads, from the inbox or a tapped push: it marks the notification read,
 * which says whose record it's about (`patient_hin`), then opens it. About a dependant or someone
 * the patient is proxy for, it switches to their record first, so the page reads theirs. An
 * appointment opens its page, a prescription the medicines and a failed payment the bills; a
 * result, consultation note, discharge summary, blood group or genotype shows here; an allergy or a
 * condition opens its page, and a report sent to a facility or DocuHealth its page. A proxy grant's news opens Family &
 * proxy on that grant, on the patient's own record: grants are the account's, not a record's.
 */
export function NotificationOpen({
  type,
  id,
  notification,
}: {
  type: string;
  id: string;
  notification: string;
}) {
  const markRead = useMarkNotificationRead();
  const marked = useRef(false);
  // Whose record: undefined until marking it read answers (or fails: then the patient's own).
  const [patientHin, setPatientHin] = useState<string | null | undefined>(
    notification ? undefined : null,
  );
  useEffect(() => {
    if (!notification || marked.current) return;
    marked.current = true;
    markRead.mutate(notification, {
      onSuccess: (read) => setPatientHin(read.patientHin),
      // Opening it matters more than marking it: a failure opens it as the patient's own.
      onError: () => setPatientHin(null),
    });
  }, [notification, markRead]);

  const target = (notificationTargets as readonly string[]).includes(type)
    ? (type as NotificationTarget)
    : null;
  const other = useSwitchToRecordOf(target === "proxy_grant" ? null : (patientHin ?? null));

  if (target === "proxy_grant") {
    return <Navigate to="/patient/family" search={id ? { grant: id } : {}} replace />;
  }
  if (patientHin === undefined || other === undefined) return <CardSkeleton lines={5} />;

  if (target === "appointment" && id) {
    return (
      <Navigate to="/patient/appointments/$appointmentId" params={{ appointmentId: id }} replace />
    );
  }
  if (target === "allergy" && id) {
    return (
      <Navigate to="/patient/health/allergies/$allergyId" params={{ allergyId: id }} replace />
    );
  }
  if (target === "condition" && id) {
    return (
      <Navigate to="/patient/health/conditions/$conditionId" params={{ conditionId: id }} replace />
    );
  }
  if (target === "support_ticket" && id) {
    return <Navigate to="/patient/help/reports/$reportId" params={{ reportId: id }} replace />;
  }
  // TODO(api): no patient read for a prescription yet (notifications handoff, section 2).
  if (target === "prescription") return <Navigate to="/patient/health/medications" replace />;
  if (target === "billing") return <Navigate to="/patient/bills" replace />;
  if (isRecordTarget(target) && id) {
    return <NotificationRecordPage target={target} id={id} actingFor={other} />;
  }
  // Nothing to open (an event the app doesn't know yet): home, where the bell is.
  return <Navigate to="/patient" replace />;
}

/**
 * When `hin` is a dependant's or someone's the patient is proxy for, switches to their record and
 * answers their HIN once it's showing; null for anyone else (the patient's own record) and
 * undefined until known.
 */
function useSwitchToRecordOf(hin: string | null): string | null | undefined {
  const userId = useAuthStore((state) => state.session?.user.id);
  const switchTo = useActiveProfileStore((state) => state.switchTo);
  const current = useActiveProfileStore((state) => state.profile);
  const dependants = useQuery({ ...dependantsQuery(), enabled: !!hin });
  const held = useQuery({ ...heldProxiesQuery(), enabled: !!hin });
  const settled = (query: { data?: unknown; isError: boolean }) => !!query.data || query.isError;
  const ready = !!hin && settled(dependants) && settled(held);

  const grant = hin ? held.data?.find((each) => each.patient.hin === hin) : undefined;
  const profile: ActiveProfile | null =
    !hin || !ready
      ? null
      : dependants.data?.some((each) => each.hin === hin)
        ? { kind: "dependant", hin }
        : grant
          ? { kind: "proxy", grantId: grant.id, hin }
          : null;
  const showing =
    !!profile && current.kind === profile.kind && "hin" in current && current.hin === hin;

  // Keyed on what the profile is, not the object (a new one each render).
  const kind = profile?.kind ?? null;
  const grantId = profile?.kind === "proxy" ? profile.grantId : null;
  useEffect(() => {
    if (!hin || !kind || showing || !userId) return;
    switchTo(
      userId,
      kind === "proxy" && grantId ? { kind, grantId, hin } : { kind: "dependant", hin },
    );
  }, [hin, kind, grantId, showing, userId, switchTo]);

  if (!hin) return null;
  if (!ready) return undefined;
  if (!profile) return null;
  return showing ? hin : undefined;
}
