import { CheckIcon, XIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogDescription, DialogTitle } from "@/components/ui/dialog";

/**
 * A sharing change went through ("Sharing stopped", "Access updated!"): a green check, `title`,
 * `description`, and Done, with `secondary` (e.g. "View my shares") beside it. Goes inside a
 * dialog; Done and the close button close it.
 */
export function ShareDoneStep({
  title,
  description,
  secondary,
}: {
  title: string;
  description: string;
  secondary?: ReactNode;
}) {
  return (
    <div className="relative flex flex-col items-center gap-3 px-6 pt-8 pb-6 text-center">
      <DialogClose asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          className="absolute top-5 right-6 rounded-full bg-line hover:bg-divider"
        >
          <XIcon className="size-4" />
          <span className="sr-only">Close</span>
        </Button>
      </DialogClose>
      <span className="grid size-16 place-content-center rounded-full bg-success-100">
        <span className="grid size-11 place-content-center rounded-full bg-success-500 text-white">
          <CheckIcon weight="bold" className="size-6" />
        </span>
      </span>
      <DialogTitle className="type-h4 text-fg-heading">{title}</DialogTitle>
      <DialogDescription className="max-w-80 type-body-sm-regular text-fg-caption">
        {description}
      </DialogDescription>
      <div className="mt-3 flex w-full gap-3 *:h-11 *:flex-1">
        {secondary}
        <DialogClose asChild>
          <Button type="button" className="type-heading-sm">
            Done
          </Button>
        </DialogClose>
      </div>
    </div>
  );
}
