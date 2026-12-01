import { Switch } from "@/components/ui/switch";

/** "Include device details": the browser and device an app issue happened on, on or off. */
export function SupportDeviceSwitch({
  device,
  checked,
  onChange,
}: {
  device: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-card px-4 py-3">
      <span className="flex min-w-0 flex-1 flex-col">
        <span id="reportDeviceLabel" className="type-body-sm-medium text-fg-heading">
          Include device details
        </span>
        <span id="reportDeviceDetail" className="truncate type-caption text-fg-caption">
          {device}
        </span>
      </span>
      <Switch
        checked={checked}
        onCheckedChange={onChange}
        aria-labelledby="reportDeviceLabel"
        aria-describedby="reportDeviceDetail"
      />
    </div>
  );
}
