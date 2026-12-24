import { FileIcon, FilePdfIcon, type IconProps, ImageIcon } from "@phosphor-icons/react";
import type { PrivateFile } from "@/lib/private-files";

const icons = { images: ImageIcon, pdf: FilePdfIcon, file: FileIcon };

/** The icon for a private file: a picture, a PDF, or any other file. */
export function FileKindIcon({ kind, ...props }: IconProps & { kind: PrivateFile["kind"] }) {
  const Icon = icons[kind];
  return <Icon aria-hidden {...props} />;
}
