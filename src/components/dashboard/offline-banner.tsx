import { WifiHighIcon, WifiSlashIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { useOnline } from "@/hooks/use-online";
import { cn } from "@/lib/utils";

/** How long "You're back online" stays. */
const BACK_FOR = 3000;

/**
 * A slim strip under a dashboard's top bar while there's no network connection; it stays there as
 * the page scrolls. Once the connection is back it says so for a moment, then goes.
 */
export function OfflineBanner() {
  const online = useOnline();
  const [wasOffline, setWasOffline] = useState(!online);
  if (!online && !wasOffline) setWasOffline(true);

  useEffect(() => {
    if (!online || !wasOffline) return;
    const timer = setTimeout(() => setWasOffline(false), BACK_FOR);
    return () => clearTimeout(timer);
  }, [online, wasOffline]);

  const Icon = online ? WifiHighIcon : WifiSlashIcon;
  return (
    // Always there, so a screen reader hears it when it fills.
    <output className="sticky top-20 z-10 block">
      {(!online || wasOffline) && (
        <span
          className={cn(
            "flex items-center justify-center gap-2 px-4 py-1.5 text-center type-caption-medium",
            online ? "bg-success-100 text-success-700" : "bg-warning-100 text-warning-700",
          )}
        >
          <Icon aria-hidden className="size-4 shrink-0" />
          {online
            ? "You’re back online."
            : "You’re offline. This page will catch up when your connection is back."}
        </span>
      )}
    </output>
  );
}
