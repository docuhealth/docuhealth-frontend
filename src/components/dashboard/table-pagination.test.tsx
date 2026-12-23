import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TablePagination } from "@/components/dashboard/table-pagination";
import { renderWithProviders } from "@/test/render";

const scrollIntoView = vi.fn();
Element.prototype.scrollIntoView = scrollIntoView;

function setUp({ phone, top }: { phone: boolean; top: number }) {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query) => ({ matches: phone, media: query }) as MediaQueryList,
  );
  const onPageChange = vi.fn();
  const { user } = renderWithProviders(
    <section aria-label="Patients">
      <TablePagination page={5} pageSize={10} total={91} onPageChange={onPageChange} />
    </section>,
  );
  const list = screen.getByRole("region", { name: "Patients" });
  vi.spyOn(list, "getBoundingClientRect").mockReturnValue({ top } as DOMRect);
  return { user, list, onPageChange };
}

describe("TablePagination", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    scrollIntoView.mockClear();
  });

  it("goes to the top of the list when the page changes on a phone", async () => {
    const { user, list, onPageChange } = setUp({ phone: true, top: -1300 });
    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(onPageChange).toHaveBeenCalledWith(6);
    expect(scrollIntoView.mock.contexts).toEqual([list]);
  });

  it("stays put when the top of the list is already in sight", async () => {
    const { user } = setUp({ phone: true, top: 120 });
    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("stays put on wider screens", async () => {
    const { user, onPageChange } = setUp({ phone: false, top: -1300 });
    await user.click(screen.getByRole("button", { name: "Page 10" }));
    expect(onPageChange).toHaveBeenCalledWith(10);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
