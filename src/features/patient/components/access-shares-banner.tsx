import { ShareNetworkIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import type { Share } from "@/features/patient/api/pending-sharing";
import { activeSharesBanner } from "@/features/patient/lib/sharing";

/**
 * Over Access history: "1 active share · Dr. John Doe · ends 21 Oct" and Manage (that share's
 * details, or "Your shares" when there are several). Nothing when no share runs.
 */
export function AccessSharesBanner({ running }: { running: Share[] }) {
  const banner = activeSharesBanner(running);
  if (!banner) return null;
  return (
    <div className="flex items-center gap-3 rounded-xl bg-brand-50 px-4 py-3">
      <span className="grid size-9 shrink-0 place-content-center rounded-md bg-card text-primary">
        <ShareNetworkIcon aria-hidden className="size-5" />
      </span>
      <p className="flex min-w-0 flex-1 flex-col">
        <span className="type-body-sm-medium text-fg-heading">{banner.title}</span>
        <span className="truncate type-caption text-fg-body">{banner.detail}</span>
      </p>
      {banner.shareId ? (
        <Link
          to="/patient/sharing/shares/$shareId"
          params={{ shareId: banner.shareId }}
          search={{ from: "access" }}
          aria-label="Manage active share"
          className="type-body-sm-medium text-primary hover:underline"
        >
          Manage
        </Link>
      ) : (
        <Link
          to="/patient/sharing/shares"
          aria-label="Manage active shares"
          className="type-body-sm-medium text-primary hover:underline"
        >
          Manage
        </Link>
      )}
    </div>
  );
}
