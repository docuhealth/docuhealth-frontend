import { DotsThreeVerticalIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  ActionMenuContent,
  ActionMenuItem,
} from "@/features/hospital-admin/components/action-menu";

export type CarePlanMenuItem = { label: string; onSelect: () => void };

/** The ⋯ on a problem, goal or intervention: its actions, named for screen readers by `label`. */
export function CarePlanRowMenu({ label, items }: { label: string; items: CarePlanMenuItem[] }) {
  if (!items.length) return null;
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
