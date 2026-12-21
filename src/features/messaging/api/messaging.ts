import { type QueryClient, queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { actingHeaders } from "@/features/patient/lib/acting-for";
import { request } from "@/lib/api";
import { fullName, optionalText } from "@/lib/staff-profile";

// Chat between a patient's side (the patient, a guardian or a proxy with the message power) and
// their care providers (chat handoff, backend PR 137). The patient starts a chat from the New
// message picker; staff only read and answer. Messages come over REST: a thread keeps the highest
// `seq` it holds and fetches only what's after it (on open, on a push, when the tab comes back,
// and every 20–30 s while open). A send carries a `client_id` made once and reused on every
// retry, so a retry never doubles a message. The picker, the list and starting a chat need
// `X-Acting-For` when acting for someone; anything addressed by an id doesn't.

/** Whose screens: the patient app, or a staff member's inbox. */
export type Side = "patient" | "staff";

const BASE = "/api/messaging";
const at = (path: string, ...ids: string[]) =>
  ids.reduce((url, id) => url.replace(":id", encodeURIComponent(id)), `${BASE}${path}`);

/**
 * Cache keys. The patient's sit under "patient", "messages", with the HIN being viewed, so they're
 * dropped when the viewed patient changes (lib/acting-for.ts) and never show the last one's.
 */
export const messagingKeys = {
  all: (side: Side) =>
    side === "patient" ? (["patient", "messages"] as const) : (["staff-messages"] as const),
  scope: (side: Side) =>
    [
      ...messagingKeys.all(side),
      side === "patient" ? (actingHeaders()?.["X-Acting-For"] ?? "self") : "me",
    ] as const,
  list: (side: Side) => [...messagingKeys.scope(side), "list"] as const,
  conversation: (side: Side, id: string) =>
    [...messagingKeys.scope(side), "conversation", id] as const,
  thread: (side: Side, id: string) => [...messagingKeys.scope(side), "thread", id] as const,
  picker: (side: Side, ...rest: string[]) =>
    [...messagingKeys.scope(side), "picker", ...rest] as const,
};

const listHeaders = (side: Side) => (side === "patient" ? actingHeaders() : undefined);

/** `FacilityBasicInfo`, as the name and kind the screens show. */
const facilitySchema = z
  .object({ sqid: z.string(), name: z.string(), type: z.string().nullish() })
  .nullish()
  .transform((facility) =>
    facility
      ? { id: facility.sqid, name: facility.name.trim(), type: facility.type ?? null }
      : null,
  );

const personSchema = z
  .object({
    sqid: z.string().nullish(),
    firstname: z.string().nullish(),
    lastname: z.string().nullish(),
    role: z.string().nullish(),
    specialization: z.string().nullish(),
  })
  .nullish()
  .transform((person) =>
    person
      ? {
          id: person.sqid ?? null,
          name: fullName(person.firstname?.trim() ?? "", person.lastname?.trim() ?? ""),
          role: person.role || null,
          specialization: person.specialization?.trim() || null,
        }
      : null,
  );

/**
 * `sender_info`: who typed it. TODO(api): the schema leaves it open; a staff sender has a name,
 * the role and the facility they had when they sent it, and a patient-side sender a name and
 * `sent_for_patient` (true when a guardian or proxy typed it for the patient).
 */
const senderSchema = z
  .looseObject({})
  .nullish()
  .transform((info) => {
    const record = (info ?? {}) as Record<string, unknown>;
    const text = (key: string) =>
      typeof record[key] === "string" ? (record[key] as string).trim() : "";
    const facility = record.facility_info ?? record.facility;
    const facilityName =
      typeof facility === "string"
        ? facility
        : facility && typeof facility === "object" && "name" in facility
          ? String((facility as { name: unknown }).name)
          : null;
    return {
      name:
        fullName(text("firstname"), text("lastname")) || text("name") || text("full_name") || null,
      role: text("role") || null,
      facility: facilityName,
      /** The patient's side typed it (the patient, a guardian or a proxy), not a staff member. */
      patientSide: "sent_for_patient" in record,
      /** A guardian or proxy typed it for the patient. */
      forPatient: record.sent_for_patient === true,
    };
  });

/** `Message`. */
const messageSchema = z
  .object({
    sqid: z.string(),
    seq: z.number(),
    client_id: z.string().nullish(),
    body: z.string().catch(""),
    is_deleted: z.boolean().catch(false),
    created_at: z.string(),
    sent_by_me: z.boolean().catch(false),
    read_by_staff: z.boolean().catch(false),
    sender_info: senderSchema,
  })
  .transform((message) => ({
    id: message.sqid,
    seq: message.seq,
    clientId: message.client_id ?? null,
    body: message.is_deleted ? "" : message.body,
    deleted: message.is_deleted,
    at: message.created_at,
    mine: message.sent_by_me,
    readByStaff: message.read_by_staff,
    sender: message.sender_info,
  }));
export type ChatMessage = z.output<typeof messageSchema>;

/** `Conversation`: one row of the list, or one thread's header. */
const conversationSchema = z
  .object({
    sqid: z.string(),
    kind: z.enum(["direct", "facility"]).catch("direct"),
    patient_info: z
      .object({ hin: z.string(), firstname: z.string().nullish(), lastname: z.string().nullish() })
      .nullish(),
    staff_info: personSchema,
    facility_info: facilitySchema,
    group_info: facilitySchema,
    last_message: messageSchema.nullish(),
    last_message_at: z.string().nullish(),
    unread_count: z.number().catch(0),
    can_reply: z.boolean().catch(true),
  })
  .transform((chat) => ({
    id: chat.sqid,
    /** A unit's shared inbox (pharmacy, lab, radiology), not one person. */
    unit: chat.kind === "facility",
    patient: chat.patient_info
      ? {
          hin: chat.patient_info.hin,
          name:
            fullName(
              chat.patient_info.firstname?.trim() ?? "",
              chat.patient_info.lastname?.trim() ?? "",
            ) || chat.patient_info.hin,
        }
      : null,
    staff: chat.staff_info,
    facility: chat.facility_info,
    /** The hospital the unit belongs to, or the unit itself: the facility chips. */
    group: chat.group_info ?? chat.facility_info,
    lastMessage: chat.last_message ?? null,
    lastMessageAt: chat.last_message_at ?? chat.last_message?.at ?? null,
    unread: chat.unread_count,
    /** False once the staff member has left: it can be read, not answered. */
    canReply: chat.can_reply,
  }));
export type Conversation = z.output<typeof conversationSchema>;

const page = <T extends z.ZodType>(item: T) =>
  z.object({ count: z.number().catch(0), next: z.string().nullish(), results: z.array(item) });

/** The chats, latest message first (one with no messages last). */
export const conversationsQuery = (side: Side) =>
  queryOptions({
    queryKey: messagingKeys.list(side),
    queryFn: () =>
      request(page(conversationSchema), {
        url: at("/conversations"),
        params: { page: 1, size: 100 },
        headers: listHeaders(side),
      }).then((result) => result.results),
  });

/** One chat: what a tapped push opens first, as it names the patient (`patient.hin`). */
export const conversationQuery = (side: Side, id: string) =>
  queryOptions({
    queryKey: messagingKeys.conversation(side, id),
    queryFn: () => request(conversationSchema, { url: at("/conversations/:id", id) }),
  });

/** Merge by `seq`: a message fetched twice (or a send's answer and a fetch) shows once. */
export function mergeMessages(held: ChatMessage[], incoming: ChatMessage[]) {
  const bySeq = new Map(held.map((message) => [message.seq, message]));
  for (const message of incoming) bySeq.set(message.seq, message);
  return [...bySeq.values()].sort((a, b) => a.seq - b.seq);
}

const messagesPage = page(messageSchema);

/**
 * A thread's messages, oldest first. The first read is the newest 50; after that only what's
 * after the highest `seq` held, following `next` until it reaches one already held. A gap in the
 * numbers means a page was missed: then the newest 50 again.
 */
async function fetchThread(id: string, held: ChatMessage[] | undefined) {
  const url = at("/conversations/:id/messages", id);
  if (!held?.length) {
    const first = await request(messagesPage, { url, params: { size: 50 } });
    return mergeMessages([], first.results);
  }
  const last = held.at(-1)!.seq;
  let fresh: ChatMessage[] = [];
  for (let number = 1; number <= 20; number += 1) {
    const next = await request(messagesPage, {
      url,
      params: { after_seq: last, size: 100, page: number },
    });
    fresh = fresh.concat(next.results);
    if (!next.next || next.results.some((message) => message.seq <= last + 1)) break;
  }
  const merged = mergeMessages(held, fresh);
  const gap = merged.some(
    (message, index) => index > 0 && message.seq - merged[index - 1]!.seq > 1,
  );
  if (gap && fresh.length) {
    const newest = await request(messagesPage, { url, params: { size: 50 } });
    return mergeMessages(merged, newest.results);
  }
  return merged;
}

export const threadQuery = (side: Side, id: string) =>
  queryOptions({
    queryKey: messagingKeys.thread(side, id),
    queryFn: ({ client, queryKey }) =>
      fetchThread(id, client.getQueryData<ChatMessage[]>(queryKey)),
  });

/** Put a message the server answered with into the thread, and the list row's last message. */
function holdMessage(
  queryClient: QueryClient,
  side: Side,
  conversationId: string,
  message: ChatMessage,
) {
  queryClient.setQueryData<ChatMessage[]>(messagingKeys.thread(side, conversationId), (held) =>
    mergeMessages(held ?? [], [message]),
  );
  queryClient.setQueryData<Conversation[]>(messagingKeys.list(side), (list) =>
    list?.map((chat) =>
      chat.id === conversationId && (!chat.lastMessage || chat.lastMessage.seq <= message.seq)
        ? {
            ...chat,
            lastMessage: message,
            lastMessageAt: message.at,
            unread: message.mine ? 0 : chat.unread,
          }
        : chat,
    ),
  );
}

/**
 * Send a message. `clientId` is made when Send is pressed and reused on every retry: a 200 means
 * it was already saved, and answers with the first one, which replaces the pending bubble.
 */
export function useSendMessage(side: Side, conversationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ clientId, body }: { clientId: string; body: string }) =>
      request(messageSchema, {
        method: "POST",
        url: at("/conversations/:id/messages", conversationId),
        data: { client_id: clientId, body },
      }),
    onSuccess: (message) => holdMessage(queryClient, side, conversationId, message),
  });
}

/** Mark read up to the newest message shown. Moves forward only; the row's badge clears at once. */
export function useMarkRead(side: Side) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ conversationId, seq }: { conversationId: string; seq: number }) =>
      request(z.unknown(), {
        method: "POST",
        url: at("/conversations/:id/read", conversationId),
        data: { seq },
      }),
    onMutate: ({ conversationId }) =>
      queryClient.setQueryData<Conversation[]>(messagingKeys.list(side), (list) =>
        list?.map((chat) => (chat.id === conversationId ? { ...chat, unread: 0 } : chat)),
      ),
  });
}

/** Delete one of your own messages: it stays in the thread as "This message was deleted". */
export function useDeleteMessage(side: Side, conversationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (message: ChatMessage) =>
      request(z.unknown(), { method: "DELETE", url: at("/messages/:id", message.id) }),
    onSuccess: (_, message) =>
      holdMessage(queryClient, side, conversationId, { ...message, body: "", deleted: true }),
  });
}

// ---------------------------------------------------------------------------------------------
// The patient's New message picker: facility → kind of staff (and unit) → person.

const pickerFacilitySchema = z
  .object({
    sqid: z.string(),
    name: z.string(),
    type: z.string().nullish(),
    city: optionalText,
    state: optionalText,
  })
  .transform((facility) => ({
    id: facility.sqid,
    name: facility.name.trim(),
    type: facility.type ?? null,
    place: [facility.city, facility.state].filter(Boolean).join(", ") || null,
  }));

/** Hospitals the patient has been to, and standalone labs and radiology units they've visited. */
export const pickerFacilitiesQuery = () =>
  queryOptions({
    queryKey: messagingKeys.picker("patient", "facilities"),
    queryFn: () =>
      request(page(pickerFacilitySchema), {
        url: at("/facilities"),
        params: { page: 1, size: 100 },
        headers: actingHeaders(),
      }).then((result) => result.results),
    staleTime: 0,
  });

const roleSchema = z
  .object({ role: z.string(), facility_info: facilitySchema, unit_inbox: z.boolean().catch(false) })
  .transform((row) => ({ role: row.role, unit: row.facility_info, unitInbox: row.unit_inbox }));
export type PickerRole = z.output<typeof roleSchema>;

/** The kinds of staff at a facility, one per role and unit (a hospital's pharmacy is its own). */
export const pickerRolesQuery = (facilityId: string) =>
  queryOptions({
    queryKey: messagingKeys.picker("patient", "roles", facilityId),
    queryFn: () =>
      request(z.array(roleSchema), {
        url: at("/facilities/:id/roles", facilityId),
        headers: actingHeaders(),
      }),
    staleTime: 0,
  });

const staffSchema = z
  .object({
    sqid: z.string(),
    firstname: z.string().catch(""),
    lastname: z.string().catch(""),
    role: z.string().nullish(),
    specialization: optionalText,
    facility_info: facilitySchema,
  })
  .transform((person) => ({
    id: person.sqid,
    name: fullName(person.firstname.trim(), person.lastname.trim()),
    role: person.role ?? null,
    specialization: person.specialization,
    unit: person.facility_info,
  }));

/** The people in one role at a facility (and its arms). */
export const pickerStaffQuery = (facilityId: string, role: string) =>
  queryOptions({
    queryKey: messagingKeys.picker("patient", "staff", facilityId, role),
    queryFn: () =>
      request(page(staffSchema), {
        url: at("/facilities/:id/staff", facilityId),
        params: { role, page: 1, size: 100 },
        headers: actingHeaders(),
      }).then((result) => result.results),
    staleTime: 0,
  });

/**
 * Open a chat with a person (`staff`) at a unit, or with the unit's shared inbox (no `staff`).
 * 201 started and 200 already there both open it.
 */
export function useStartChat() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ facility, staff }: { facility: string; staff?: string }) =>
      request(conversationSchema, {
        method: "POST",
        url: at("/conversations"),
        data: staff ? { facility, staff } : { facility },
        headers: actingHeaders(),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: messagingKeys.list("patient") }),
  });
}
