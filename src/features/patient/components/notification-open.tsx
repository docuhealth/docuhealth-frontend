import { Navigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import {
  isRecordTarget,
  type NotificationTarget,
  notificationTargets,
  useMarkNotificationRead,
} from "@/features/patient/api/notifications";
import { NotificationRecordPage } from "@/features/patient/components/notification-record-page";

/**
 * Where a notification leads, from the inbox or a tapped push: it marks the notification read,
 * then opens what it's about. An appointment opens its page, a prescription the medicines and a
 * failed payment the bills; a result, consultation note or discharge summary shows here.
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
  useEffect(() => {
    if (!notification || marked.current) return;
    marked.current = true;
    // Opening it matters more than marking it: a failure here shows nothing.
    markRead.mutate(notification);
  }, [notification, markRead]);

  const target = (notificationTargets as readonly string[]).includes(type)
    ? (type as NotificationTarget)
    : null;

  if (target === "appointment" && id) {
    return (
      <Navigate to="/patient/appointments/$appointmentId" params={{ appointmentId: id }} replace />
    );
  }
  // TODO(api): no patient read for a prescription yet (notifications handoff, section 2).
  if (target === "prescription") return <Navigate to="/patient/health/medications" replace />;
  if (target === "billing") return <Navigate to="/patient/bills" replace />;
  if (isRecordTarget(target) && id) return <NotificationRecordPage target={target} id={id} />;
  // Nothing to open (an event the app doesn't know yet): home, where the bell is.
  return <Navigate to="/patient" replace />;
}
