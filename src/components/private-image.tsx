import { type ReactNode, useState } from "react";

/**
 * An image behind a link that expires. Each read brings a new link for the same picture, so the
 * one that loaded is kept until it fails; then the latest link is tried, and `fallback` shows if
 * there's no other. Give it a `key` for the file it shows.
 */
export function PrivateImage({
  src,
  alt,
  className,
  fallback,
}: {
  src: string | null;
  alt: string;
  className?: string;
  fallback: ReactNode;
}) {
  const [used, setUsed] = useState(src);
  const [failed, setFailed] = useState<string | null>(null);
  if (used !== src && (used === null || used === failed)) setUsed(src);

  if (!used || used === failed) return fallback;
  return <img src={used} alt={alt} className={className} onError={() => setFailed(used)} />;
}
