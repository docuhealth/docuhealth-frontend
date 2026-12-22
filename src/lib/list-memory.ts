import { type LinkProps, useLocation } from "@tanstack/react-router";
import { isAxiosError } from "axios";
import { useCallback, useEffect, useState } from "react";
import { useActiveProfileStore } from "@/stores/active-profile-store";
import { useAuthStore } from "@/stores/auth-store";

/**
 * How each list was left (its tab, page, search and filters), so opening a row and coming back
 * shows the same rows. Kept in memory only, since a search can be a patient's name: a reload, a
 * page opened from the menu, signing out and switching whose record is open all forget it.
 */
const values = new Map<string, unknown>();

/** The address filters (`?period=…`) each page was last open with, by its path. */
const searches = new Map<string, LinkProps["search"]>();

/** Lists start fresh from here on. */
export function forgetLists() {
  values.clear();
  searches.clear();
}

useAuthStore.subscribe(({ session }) => {
  if (!session) forgetLists();
});
useActiveProfileStore.subscribe(forgetLists);

/** `useState` for a list's tab, page, search or filter, kept under `key` while a row is open. */
export function useListState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => (values.has(key) ? (values.get(key) as T) : initial));
  const set = useCallback(
    (next: T) => {
      values.set(key, next);
      setValue(next);
    },
    [key],
  );
  return [value, set] as const;
}

/** Notes the open page's address filters; returns those a page was last open with. */
export function useRememberSearch() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    searches.set(pathname, search);
  }, [pathname, search]);
  return (to: LinkProps["to"]) => (to ? searches.get(to) : undefined);
}

/**
 * Steps back a page when the open one no longer exists (a 404): its last row was dealt with while
 * its details were open.
 */
export function usePageInRange(error: unknown, page: number, setPage: (page: number) => void) {
  const gone = page > 1 && isAxiosError(error) && error.response?.status === 404;
  useEffect(() => {
    if (gone) setPage(page - 1);
  }, [gone, page, setPage]);
}
