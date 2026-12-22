import { act, renderHook } from "@testing-library/react";
import { AxiosError, type AxiosResponse } from "axios";
import { describe, expect, it, vi } from "vitest";
import { forgetLists, useListState, usePageInRange } from "@/lib/list-memory";
import { useAuthStore } from "@/stores/auth-store";

const openList = () => renderHook(() => useListState<string>("test.tab", "pending"));

/** Open the list, switch to Completed, and open a row (the list goes away). */
function leaveOnCompleted() {
  const list = openList();
  expect(list.result.current[0]).toBe("pending");
  act(() => list.result.current[1]("completed"));
  list.unmount();
}

const failed = (status: number) =>
  new AxiosError("Failed", undefined, undefined, undefined, { status } as AxiosResponse);

describe("useListState", () => {
  it("comes back as the list was left", () => {
    leaveOnCompleted();
    expect(openList().result.current[0]).toBe("completed");
  });

  it("starts fresh from the menu and for the next person", () => {
    leaveOnCompleted();
    forgetLists();
    expect(openList().result.current[0]).toBe("pending");
    forgetLists();
    leaveOnCompleted();
    useAuthStore.getState().clearSession();
    expect(openList().result.current[0]).toBe("pending");
  });
});

describe("usePageInRange", () => {
  it("steps back only from a page that's gone", () => {
    const setPage = vi.fn();
    renderHook(() => usePageInRange(failed(500), 3, setPage));
    renderHook(() => usePageInRange(failed(404), 1, setPage));
    expect(setPage).not.toHaveBeenCalled();
    renderHook(() => usePageInRange(failed(404), 3, setPage));
    expect(setPage).toHaveBeenCalledWith(2);
  });
});
