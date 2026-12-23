import type { Shown } from "@/hooks/use-scroll-pill";

/**
 * A small bar showing a row has more to scroll to, and where you are in it. It stands in for the
 * browser's scrollbar (`no-scrollbar` on the row): phones show that only while scrolling, desktops
 * too heavily.
 */
export function ScrollPill({ shown }: { shown: Shown | null }) {
  if (!shown) return null;
  return (
    <span aria-hidden className="mx-auto mt-2 block h-1 w-16 overflow-hidden rounded-full bg-line">
      <span
        className="block h-full rounded-full bg-primary/50"
        style={{ width: `${shown.size * 100}%`, marginLeft: `${shown.start * 100}%` }}
      />
    </span>
  );
}
