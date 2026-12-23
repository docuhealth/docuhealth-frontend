import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { env } from "@/env";
import { request } from "@/lib/api";
import { type HomeContactValues, homeContactBody } from "@/lib/home-contact";
import { NotAvailableYetError } from "@/lib/not-available";

// TODO(api): growing up on DocuHealth (the "teen" and "teen becomes an adult" designs), which the
// API doesn't serve yet: whether the signed-in patient is a teen whose guardian still has access,
// or has turned 18 and must claim the account; their private visits; and who sees their record.
// On the mock dev server (`npm run dev`) these come from src/mocks/patient-life-stage.ts (log in
// as teen@… or adult@…); on staging and live there's nothing, so everyone gets the usual screens.

const PENDING = "/api/pending/patient/life-stage";

const mocked = () => import.meta.env.DEV && env.VITE_ENABLE_MOCKS;

/** The mock server's demo data in dev; `empty` everywhere else. */
function pendingRequest<T extends z.ZodType>(schema: T, path: string, empty: z.output<T>) {
  if (!mocked()) return Promise.resolve(empty);
  return request(schema, { url: `${PENDING}${path}` });
}

/** An action on the mock server in dev; everywhere else it fails, saying `what` can't be done yet. */
function pendingAction(what: string, path: string, data?: unknown) {
  if (!mocked()) return Promise.reject(new NotAvailableYetError(what));
  return request(z.unknown(), { method: "POST", url: `${PENDING}${path}`, data });
}

const lifeStageKeys = {
  all: ["patient", "pending", "life-stage"] as const,
  of: (what: string) => [...lifeStageKeys.all, what] as const,
};

const guardianSchema = z.object({
  hin: z.string(),
  name: z.string(),
  firstName: z.string(),
  /** What they are to the patient: "Parent". */
  relationship: z.string(),
  photoUrl: z.string().nullable(),
  /** When their access as a guardian ended; null while it runs. */
  accessEndedAt: z.string().nullable(),
});
export type Guardian = z.output<typeof guardianSchema>;

const lifeStageSchema = z
  .object({
    /** 13–17 with their own login; 18 and still to claim it; or an adult who has. */
    stage: z.enum(["teen", "claim", "adult"]),
    dob: z.string(),
    guardian: guardianSchema.nullable(),
  })
  .nullable();

/** Where the signed-in patient is between their guardian's care and their own; usually null. */
export const lifeStageQuery = () =>
  queryOptions({
    queryKey: lifeStageKeys.of("stage"),
    queryFn: () => pendingRequest(lifeStageSchema, "", null),
    staleTime: 5 * 60_000,
  });

const privateVisitSchema = z.object({
  id: z.string(),
  kind: z.enum(["consultation", "notes", "follow_up"]),
  title: z.string(),
  at: z.string(),
  doctor: z.string().nullable(),
  facility: z.string().nullable(),
  notes: z.string().nullable(),
});
export type PrivateVisit = z.output<typeof privateVisitSchema>;

/** The visits a teen's guardian can't see. */
export const privateVisitsQuery = () =>
  queryOptions({
    queryKey: lifeStageKeys.of("private-visits"),
    queryFn: () => pendingRequest(z.array(privateVisitSchema), "/private-visits", []),
  });

const recordAccessSchema = z.object({
  careTeam: z.array(z.string()),
  activity: z.array(
    z.object({ id: z.string(), title: z.string(), at: z.string(), detail: z.string().nullable() }),
  ),
});
export type AccessActivity = z.output<typeof recordAccessSchema>["activity"][number];

/** The facilities treating a teen, and what lately happened with their record. */
export const recordAccessQuery = () =>
  queryOptions({
    queryKey: lifeStageKeys.of("record-access"),
    queryFn: () =>
      pendingRequest(recordAccessSchema, "/record-access", { careTeam: [], activity: [] }),
  });

/** Send the code that starts claiming the account, to the phone or email they sign in with. */
export const useSendClaimCode = () =>
  useMutation({ mutationFn: () => pendingAction("Claiming your account", "/claim/send-code") });

/** Check that code. */
export const useVerifyClaimCode = () =>
  useMutation({
    mutationFn: (code: string) =>
      pendingAction("Claiming your account", "/claim/verify-code", { code }),
  });

/** Finish: the NIN, where they live, who to call in an emergency, and a new password. */
export function useClaimAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      nin,
      password,
      ...home
    }: HomeContactValues & { nin: string; password: string }) =>
      pendingAction("Claiming your account", "/claim", { nin, password, ...homeContactBody(home) }),
    // Not awaited: the page that shows "Account claimed!" stays until they press its button.
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: lifeStageKeys.all });
    },
  });
}
