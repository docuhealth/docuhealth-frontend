import type { ComponentProps } from "react";
import { DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

/**
 * A dashboard's action menus: a row's ⋯, the banner's pencil, and buttons that open a list of
 * things to do ("Order", "More", "Notes"). As wide as its longest item, so none wraps.
 */
export function ActionMenuContent({
  className,
  ...props
}: ComponentProps<typeof DropdownMenuContent>) {
  return (
    <DropdownMenuContent
      align="end"
      className={cn("w-auto min-w-46 rounded-md p-2 shadow-sm ring-line", className)}
      {...props}
    />
  );
}

/**
 * An item with a 16px icon: 32px high, or 40px (`size="lg"`) under a full-size button.
 * `variant="destructive"` makes it red.
 */
export function ActionMenuItem({
  className,
  size = "sm",
  ...props
}: ComponentProps<typeof DropdownMenuItem> & { size?: "sm" | "lg" }) {
  return (
    <DropdownMenuItem
      className={cn(
        "cursor-pointer gap-2 rounded-md px-2 whitespace-nowrap text-fg-heading focus:bg-primary/10 focus:text-fg-heading data-[variant=destructive]:text-error-500 data-[variant=destructive]:focus:bg-error-100 data-[variant=destructive]:focus:text-error-500",
        size === "sm"
          ? "h-8 type-caption focus:type-caption-medium"
          : "h-10 gap-2.5 px-2.5 type-body-sm-regular [&_svg]:text-fg-caption",
        className,
      )}
      {...props}
    />
  );
}
