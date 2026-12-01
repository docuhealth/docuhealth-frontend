import { MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { cn } from "@/lib/utils";

/**
 * Search box for a dashboard table (32px, 12px text); `size="lg"` is the 48px, 14px one a page
 * header uses. `label` names it for screen readers. `clearable` adds an X that empties it.
 */
export function SearchField({
  label,
  placeholder,
  value,
  onChange,
  size = "sm",
  clearable = false,
  className,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  size?: "sm" | "lg";
  clearable?: boolean;
  className?: string;
}) {
  return (
    <InputGroup
      className={cn(
        "w-full bg-card",
        size === "lg" ? "h-12 rounded-md" : "h-8 rounded-[4px] sm:w-64",
        className,
      )}
    >
      <InputGroupAddon>
        <MagnifyingGlassIcon className={size === "lg" ? "size-5" : "size-4"} />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          size === "lg" ? "type-body-sm-regular" : "type-caption",
          clearable && "[&::-webkit-search-cancel-button]:appearance-none",
        )}
      />
      {clearable && value && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton size="icon-xs" aria-label="Clear search" onClick={() => onChange("")}>
            <XIcon />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}
