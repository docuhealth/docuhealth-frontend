import { type QueryKey, type UseQueryOptions, useQuery } from "@tanstack/react-query";
import { useViewedPerson } from "@/features/patient/lib/use-viewed-person";

/**
 * A query for data the API serves only for the signed-in patient (`…/mine`,
 * `/api/pharmacy/patients/drug-records`, `/api/patients/visits`). While they view someone else
 * it isn't fetched and reads as `empty`, so their own records never show under another name.
 * TODO(api): no endpoint serves these for a dependant or the person a proxy acts for.
 */
export function useOwnQuery<TQueryFnData, TData, TQueryKey extends QueryKey>(
  options: UseQueryOptions<TQueryFnData, Error, TData, TQueryKey>,
  empty: TData,
): { data: TData | undefined; isError: boolean } {
  const own = useViewedPerson() === "self";
  const query = useQuery({ ...options, enabled: own });
  return own ? { data: query.data, isError: query.isError } : { data: empty, isError: false };
}
