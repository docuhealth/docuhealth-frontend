import { ExportIcon, PlusSquareIcon } from "@phosphor-icons/react";

/**
 * How to add DocuHealth to an iPhone's or iPad's home screen: Apple shows web notifications only
 * to sites opened from there (iOS 16.4 or later).
 */
export function HomeScreenSteps() {
  return (
    <ol className="flex flex-col gap-2 rounded-md bg-muted px-3 py-2.5 type-caption text-fg-body">
      <li className="flex items-start gap-2">
        <span className="type-caption-medium text-fg-heading">1.</span>
        <span>
          Tap the Share button{" "}
          <ExportIcon aria-hidden className="inline size-4 align-text-bottom" /> (Safari: bottom of
          the screen; Chrome: top).
        </span>
      </li>
      <li className="flex items-start gap-2">
        <span className="type-caption-medium text-fg-heading">2.</span>
        <span>
          Choose <PlusSquareIcon aria-hidden className="inline size-4 align-text-bottom" />{" "}
          <span className="type-caption-medium text-fg-heading">Add to Home Screen</span>, then{" "}
          <span className="type-caption-medium text-fg-heading">Add</span>.
        </span>
      </li>
      <li className="flex items-start gap-2">
        <span className="type-caption-medium text-fg-heading">3.</span>
        <span>
          Open DocuHealth from your home screen, sign in, and come back here to turn notifications
          on.
        </span>
      </li>
    </ol>
  );
}
