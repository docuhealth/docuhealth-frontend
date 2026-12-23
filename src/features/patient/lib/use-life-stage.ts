import { useQuery } from "@tanstack/react-query";
import { lifeStageQuery } from "@/features/patient/api/pending-life-stage";

/** Whether the signed-in patient is a teen or has just turned 18; null for everyone else. */
export function useLifeStage() {
  const { data } = useQuery(lifeStageQuery());
  return data ?? null;
}
