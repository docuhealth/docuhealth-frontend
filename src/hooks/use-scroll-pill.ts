import { useCallback, useState } from "react";

/** Which part of a scrolled row shows, as shares of it: where it starts and how much there is. */
export type Shown = { start: number; size: number };

/**
 * Watches a row that scrolls sideways: put `watch` on it as its ref, and `shown` on a `ScrollPill`
 * under it. `shown` is null while the whole row fits.
 */
export function useScrollPill() {
  const [shown, setShown] = useState<Shown | null>(null);

  const watch = useCallback((row: HTMLDivElement | null) => {
    if (!row) return;
    const measure = () => {
      const { scrollLeft, clientWidth, scrollWidth } = row;
      // A pixel's rounding isn't something to scroll to.
      setShown(
        scrollWidth - clientWidth > 1
          ? { start: scrollLeft / scrollWidth, size: clientWidth / scrollWidth }
          : null,
      );
    };
    // The row changes size with the screen; what's in it, as counts and tabs arrive.
    const sizes = new ResizeObserver(measure);
    sizes.observe(row);
    for (const child of row.children) sizes.observe(child);
    row.addEventListener("scroll", measure, { passive: true });
    return () => {
      sizes.disconnect();
      row.removeEventListener("scroll", measure);
    };
  }, []);

  return { watch, shown };
}
