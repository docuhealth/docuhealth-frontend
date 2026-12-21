import { DotsThreeVerticalIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  ActionMenuContent,
  ActionMenuItem,
} from "@/features/hospital-admin/components/action-menu";

export type RowMenuItem = { label: string; onSelect: () => void };

/** The ⋯ on a record (a care plan part, an allergy, a condition): its actions, named for screen readers by `label`. */
export function RowMenu({ label, items }: { label: string; items: RowMenuItem[] }) {
  // No actions: keep the space, so the statuses beside it line up with the rows that have one.
  if (!items.length) return <span aria-hidden className="size-7 shrink-0" />;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          className="shrink-0 text-fg-caption"
        >
          <DotsThreeVerticalIcon weight="bold" />
        </Button>
      </DropdownMenuTrigger>
      <ActionMenuContent>
        {items.map((item) => (
          <ActionMenuItem key={item.label} onSelect={item.onSelect}>
            {item.label}
          </ActionMenuItem>
        ))}
      </ActionMenuContent>
    </DropdownMenu>
  );
}
