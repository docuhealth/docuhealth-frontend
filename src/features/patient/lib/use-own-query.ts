import { type QueryKey, type UseQueryOptions, useQuery } from "@tanstack/react-query";
import { useViewedPerson } from "@/features/patient/lib/use-viewed-person";

/**
 * A query for data served only for the signed-in patient: documents, and the pending records
 * (`api/pending*.ts`) the API doesn't have yet. While they view someone else it isn't fetched and
 * reads as `empty`, so their own records never show under another name. The records the API
 * has take `X-Acting-For` instead (`lib/acting-for.ts`).
 */
export function useOwnQuery<TQueryFnData, TData, TQueryKey extends QueryKey>(
  options: UseQueryOptions<TQueryFnData, Error, TData, TQueryKey>,
  empty: TData,
): { data: TData | undefined; isError: boolean } {
  const own = useViewedPerson() === "self";
  const query = useQuery({ ...options, enabled: own });
  return own ? { data: query.data, isError: query.isError } : { data: empty, isError: false };
}
