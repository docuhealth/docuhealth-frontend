import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { request } from "@/lib/api";
import { personSchema } from "@/lib/clinical";
import { clinicalKeys } from "@/features/clinical/api/queries";
import { compareTimes } from "@/lib/compare-times";

// A patient's medicines across every stay and visit, from their care activity feed
// (`GET /api/records/patients/{hin}/events`, doctors only): each drug record or drug order in it,
// opened in full from its event (`GET /api/records/events/{sqid}`) as the visit timeline does.

/** One medicine event: `type` is how the event detail reads its record. */
export type MedicationEvent = { id: string; type: string; at: string; by: string | null };

/** "DrugRecord", "drug-record" and "drug_record" all name the same record type. */
const typeKey = (type: string) =>
  type
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[\s-]+/g, "_")
    .toLowerCase();

const MEDICATION_TYPES = new Set(["drug_record", "drug_order"]);

/**
 * The event's record type. TODO(api): `ClinicalEvent.record` is typed as a string but arrives as
 * the record (with its `type`); a `record_type` beside it is read too.
 */
function recordTypeOf(event: { record?: unknown; record_type?: unknown }) {
  if (typeof event.record_type === "string") return event.record_type;
  const { record } = event;
  if (record && typeof record === "object" && "type" in record) {
    const { type } = record as { type: unknown };
    if (typeof type === "string") return type;
  }
  return typeof record === "string" ? record : null;
}

const eventPageSchema = z.object({
  next: z.string().nullish(),
  results: z.array(
    z
      .object({
        sqid: z.string(),
        created_at: z.iso.datetime({ offset: true }),
        staff_info: personSchema.catch(null),
        record: z.unknown().optional(),
        record_type: z.unknown().optional(),
      })
      .transform((event) => {
        const type = recordTypeOf(event);
        return type && MEDICATION_TYPES.has(typeKey(type))
          ? [{ id: event.sqid, type: typeKey(type), at: event.created_at, by: event.staff_info }]
          : [];
      }),
  ),
});

/** How many pages of the activity feed are read (100 each). */
const MAX_PAGES = 10;

/** The patient's medicine events, newest first. */
export const medicationHistoryQuery = (hin: string) =>
  queryOptions({
    queryKey: [...clinicalKeys.all, "medication-history", hin] as const,
    queryFn: async (): Promise<MedicationEvent[]> => {
      const events: MedicationEvent[] = [];
      for (let page = 1; page <= MAX_PAGES; page += 1) {
        const { next, results } = await request(eventPageSchema, {
          url: `/api/records/patients/${encodeURIComponent(hin)}/events`,
          params: { page, size: 100 },
        });
        events.push(...results.flat());
        if (!next) break;
      }
      return events.sort((a, b) => compareTimes(b.at, a.at));
    },
  });
