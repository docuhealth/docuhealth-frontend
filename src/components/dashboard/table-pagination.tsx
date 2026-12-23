import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react";
import { type ComponentProps, Fragment, useRef } from "react";
import { narrowPages, pageItems } from "@/lib/page-items";
import { cn } from "@/lib/utils";

/** Where rows are cards (see the end of index.css), so a page is several screens tall. */
const PHONE = "(max-width: 639.98px)";

/**
 * "Showing 1 to 10 of 20 entries" and round previous / page / next buttons under a table. Narrow
 * cards show fewer page numbers, so both arrows always fit. On a phone, changing page goes back up
 * to the top of the list: the element this sits in.
 */
export function TablePagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  const navRef = useRef<HTMLElement>(null);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  const items = pageItems(page, pageCount);
  const narrow = narrowPages(page, pageCount);
  const narrowInOrder = items.filter((item) => item !== "gap" && narrow.has(item));

  function goTo(next: number) {
    onPageChange(next);
    const list = navRef.current?.parentElement;
    if (list && window.matchMedia(PHONE).matches) scrollToTop(list);
  }

  return (
    // Stacked and centred on narrow cards; text left, buttons right once they fit side by side.
    <nav ref={navRef} aria-label="Pagination" className="@container pt-4">
      <div className="flex flex-col items-center gap-3 @md:flex-row @md:justify-between @md:px-4">
        <p className="type-caption text-fg-caption">
          Showing {first} to {last} of {total} entries
        </p>
        <div className="flex items-center gap-2">
          <PageButton
            aria-label="Previous page"
            disabled={page <= 1}
            onClick={() => goTo(page - 1)}
            className="bg-primary/10 text-primary hover:bg-primary/15"
          >
            <CaretLeftIcon className="size-4" />
          </PageButton>
          {items.map((item, index) => {
            if (item === "gap") {
              return <Gap key={`gap-${index}`} className="hidden @md:inline" />;
            }
            const before = narrowInOrder[narrowInOrder.indexOf(item) - 1];
            return (
              <Fragment key={item}>
                {typeof before === "number" && before < item - 1 && <Gap className="@md:hidden" />}
                <PageButton
                  aria-label={`Page ${item}`}
                  aria-current={item === page ? "page" : undefined}
                  onClick={() => goTo(item)}
                  className={cn(
                    item === page
                      ? "bg-primary text-primary-foreground"
                      : "bg-line text-fg-caption hover:text-fg-heading",
                    !narrow.has(item) && "hidden @md:grid",
                  )}
                >
                  {item}
                </PageButton>
              </Fragment>
            );
          })}
          <PageButton
            aria-label="Next page"
            disabled={page >= pageCount}
            onClick={() => goTo(page + 1)}
            className="bg-primary/10 text-primary hover:bg-primary/15"
          >
            <CaretRightIcon className="size-4" />
          </PageButton>
        </div>
      </div>
    </nav>
  );
}

/** Only when the top is out of sight, and clear of the bar fixed along the top (80px). */
function scrollToTop(list: HTMLElement) {
  if (list.getBoundingClientRect().top >= 80) return;
  list.style.scrollMarginTop = "6rem";
  list.scrollIntoView({ block: "start" });
}

/** "…" where pages are skipped. */
function Gap({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("type-body text-fg-caption", className)}>
      …
    </span>
  );
}

function PageButton({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "grid size-8 place-content-center rounded-full type-body transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:bg-line disabled:text-fg-caption",
        className,
      )}
      {...props}
    />
  );
}
