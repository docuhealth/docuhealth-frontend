import type { ReactNode } from "react";

/**
 * The documents' "nothing here": an icon on a brand-tinted square, a title, a line, and an
 * optional action (e.g. "Upload a document").
 */
export function DocumentsEmpty({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <span className="grid size-16 place-content-center rounded-xl bg-brand-50 text-primary [&_svg]:size-7">
        {icon}
      </span>
      <p className="type-title-sm text-fg-heading">{title}</p>
      <p className="max-w-110 type-body-sm-regular text-fg-caption">{description}</p>
      {action}
    </div>
  );
}
