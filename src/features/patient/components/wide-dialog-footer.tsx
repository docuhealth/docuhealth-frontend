import type { ReactNode } from "react";

/** A Settings dialog's footer with one full-width button (or two stacked), as the designs have. */
export function WideDialogFooter({ children }: { children: ReactNode }) {
  return (
    <footer className="flex flex-col gap-3 border-t px-6 py-6 *:h-11 *:w-full short:py-3">
      {children}
    </footer>
  );
}
