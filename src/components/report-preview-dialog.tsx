import { XIcon } from "@phosphor-icons/react";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

/** An A4 page's width at 96 dpi, which the official reports are laid out for. */
const PAGE_WIDTH = 794;

/**
 * An official report over the page, as it will be downloaded: a sheet of paper that scrolls,
 * shrunk to fit a narrow screen, with `action` (Download) beside Close.
 */
export function ReportPreviewDialog({
  open,
  onClose,
  action,
  children,
}: {
  open: boolean;
  onClose: () => void;
  action: ReactNode;
  children: ReactNode;
}) {
  const [zoom, setZoom] = useState(1);

  /** Keeps the sheet as wide as its room, up to its real size. */
  function fit(room: HTMLDivElement | null) {
    if (!room) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setZoom(Math.min(1, entry.contentRect.width / PAGE_WIDTH));
    });
    observer.observe(room);
    return () => observer.disconnect();
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-[56rem]"
      >
        <header className="flex items-center justify-between gap-3 border-b px-4 py-3 sm:px-6">
          <div className="flex min-w-0 flex-col">
            <DialogTitle className="type-heading-sm text-fg-heading">Original preview</DialogTitle>
            <DialogDescription className="type-caption text-fg-caption">
              This is how the download will look.
            </DialogDescription>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {action}
            <DialogClose asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                className="rounded-full bg-line hover:bg-divider"
              >
                <XIcon className="size-4" />
                <span className="sr-only">Close</span>
              </Button>
            </DialogClose>
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto bg-surface p-3 sm:p-6">
          <div ref={fit}>
            <div style={{ width: PAGE_WIDTH, zoom }} className="mx-auto shadow-md">
              {children}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
