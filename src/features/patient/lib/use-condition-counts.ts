import { useQuery } from "@tanstack/react-query";
import { conditionsQuery } from "@/features/patient/api/health-records";

/**
 * How many conditions the viewed record has, active and past (ruled-out ones count as past), for
 * the Health tiles; `undefined` while either list loads.
 */
export function useConditionCounts() {
  const active = useQuery(conditionsQuery("active")).data;
  const past = useQuery(conditionsQuery("past")).data;
  return active && past ? { active: active.length, past: past.length } : undefined;
}
