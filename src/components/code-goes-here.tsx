/**
 * Under a sign-up's phone or email field: says the code goes there, with a link to send it to
 * the other contact instead (which also becomes the login).
 */
export function CodeGoesHere({
  children,
  switchLabel,
  onSwitch,
}: {
  children: string;
  switchLabel: string;
  onSwitch: () => void;
}) {
  return (
    <p className="type-caption text-fg-caption">
      {children}{" "}
      <button
        type="button"
        onClick={onSwitch}
        className="text-primary underline underline-offset-2"
      >
        {switchLabel}
      </button>
    </p>
  );
}
