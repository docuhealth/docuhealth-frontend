import { useQuery } from "@tanstack/react-query";
import { Navigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { CardSkeleton } from "@/components/dashboard/skeletons";
import { conversationQuery } from "@/features/messaging/api/messaging";
import { dependantsQuery, heldProxiesQuery } from "@/features/patient/api/family";
import { type ActiveProfile, useActiveProfileStore } from "@/stores/active-profile-store";
import { useAuthStore } from "@/stores/auth-store";

/**
 * A tapped "New message" push: reads the chat, which names the patient it's about, switches to
 * that patient (a dependant, someone the patient is proxy for, or back to their own record), then
 * opens the chat there. A chat that's gone opens Messages.
 */
export function ConversationOpen({ id }: { id: string }) {
  const chat = useQuery({ ...conversationQuery("patient", id), retry: false });
  const hin = chat.data?.patient?.hin ?? null;
  const dependants = useQuery({ ...dependantsQuery(), enabled: !!hin });
  const held = useQuery({ ...heldProxiesQuery(), enabled: !!hin });
  const userId = useAuthStore((state) => state.session?.user.id);
  const current = useActiveProfileStore((state) => state.profile);
  const switchTo = useActiveProfileStore((state) => state.switchTo);

  const settled = (query: { data?: unknown; isError: boolean }) => !!query.data || query.isError;
  const ready = !!hin && settled(dependants) && settled(held);
  const grant = held.data?.find((each) => each.patient.hin === hin);
  const target: ActiveProfile | null = !ready
    ? null
    : dependants.data?.some((each) => each.hin === hin)
      ? { kind: "dependant", hin: hin! }
      : grant
        ? { kind: "proxy", grantId: grant.id, hin: hin! }
        : { kind: "self" };
  const showing =
    !!target &&
    current.kind === target.kind &&
    (target.kind === "self" || ("hin" in current && current.hin === target.hin));

  const key = target ? JSON.stringify(target) : null;
  useEffect(() => {
    if (!key || showing || !userId) return;
    switchTo(userId, JSON.parse(key) as ActiveProfile);
  }, [key, showing, userId, switchTo]);

  if (chat.isError) return <Navigate to="/patient/messages" replace />;
  if (!showing) return <CardSkeleton lines={5} />;
  return <Navigate to="/patient/messages" search={{ chat: id }} replace />;
}
