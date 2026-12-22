import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { clinicalKeys } from "@/features/clinical/api/queries";
import {
  allergySchema,
  bloodGroupSchema,
  conditionSchema,
  genotypeSchema,
} from "@/features/patient/api/health-records";
import { paginated, request } from "@/lib/api";

// The patient's allergies, conditions, blood group and genotype, as the nurse and doctor read and
// record them during a visit (05b). Every call names the visit: `admission` (an active admission
// here) or `check_in` (a check-in here whose consultation the doctor owns), or it's a 400. A
// doctor's entry is confirmed at once, a nurse's waits for a doctor to decide on it (confirm,
// rule out, or for an allergy "likely"). A nurse can't change a row a doctor has decided on (403).

export type HealthRecordKind = "allergies" | "conditions" | "blood-groups" | "genotypes";

/** The visit the records are read and written in. */
export type RecordVisit = { kind: "admission" | "check_in"; id: string };

const visitParams = (visit: RecordVisit) => ({ [visit.kind]: visit.id });

const schemas = {
  allergies: allergySchema,
  conditions: conditionSchema,
  "blood-groups": bloodGroupSchema,
  genotypes: genotypeSchema,
};

export type StaffAllergy = z.output<typeof allergySchema>;
export type StaffCondition = z.output<typeof conditionSchema>;
export type StaffBloodGroup = z.output<typeof bloodGroupSchema>;
export type StaffGenotype = z.output<typeof genotypeSchema>;
type RecordOf = {
  allergies: StaffAllergy;
  conditions: StaffCondition;
  "blood-groups": StaffBloodGroup;
  genotypes: StaffGenotype;
};

const path = (hin: string, kind: HealthRecordKind, ...rest: string[]) =>
  [`/api/patients/${encodeURIComponent(hin)}/${kind}`, ...rest.map(encodeURIComponent)].join("/");

const healthRecordKeys = (hin: string) => [...clinicalKeys.all, "health-records", hin] as const;

/** Every row of one kind on the patient's file, newest first, ruled-out ones too. */
export const healthRecordsQuery = <K extends HealthRecordKind>(
  hin: string,
  kind: K,
  visit: RecordVisit,
) =>
  queryOptions({
    queryKey: [...healthRecordKeys(hin), kind, visit.kind, visit.id] as const,
    queryFn: () =>
      request(paginated(schemas[kind] as unknown as z.ZodType<RecordOf[K]>), {
        url: path(hin, kind),
        params: { ...visitParams(visit), page: 1, size: 100 },
      }),
    select: (page) => page.items,
  });

const anyResponse = z.unknown();

/**
 * Add a row (no `id`), correct one (`id`, only the fields that change), or a doctor's decision on
 * one (`review`: confirmed, refuted, or presumed for an allergy).
 */
export function useSaveHealthRecord(hin: string, kind: HealthRecordKind, visit: RecordVisit) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      review,
      data = {},
    }: {
      id?: string;
      review?: "confirmed" | "presumed" | "refuted";
      data?: Record<string, string | null>;
    }) =>
      request(anyResponse, {
        method: !id ? "POST" : review ? "POST" : "PATCH",
        url: !id ? path(hin, kind) : review ? path(hin, kind, id, "review") : path(hin, kind, id),
        data: { ...visitParams(visit), ...(review ? { verification_status: review } : data) },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: healthRecordKeys(hin) }),
  });
}

/**
 * The doctor's diagnosis in this visit: filed as a record against the visit (the patient doesn't
 * see it), and it confirms the patient's condition (`condition`), or adds a confirmed one.
 */
export function useRecordDiagnosis(visit: RecordVisit) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Record<string, string | null>) =>
      request(anyResponse, {
        method: "POST",
        url: "/api/records/encounter-diagnoses",
        data: { ...visitParams(visit), ...data },
      }),
    // Its condition, and the visit's records.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: clinicalKeys.all }),
  });
}
