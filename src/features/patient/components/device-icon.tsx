import { DesktopIcon, DeviceMobileIcon, DeviceTabletIcon } from "@phosphor-icons/react";
import type { Device } from "@/features/patient/api/pending-settings";

/** A phone, a tablet or a computer. */
export function DeviceIcon({ kind }: { kind: Device["kind"] }) {
  if (kind === "tablet") return <DeviceTabletIcon aria-hidden />;
  if (kind === "computer") return <DesktopIcon aria-hidden />;
  return <DeviceMobileIcon aria-hidden />;
}
