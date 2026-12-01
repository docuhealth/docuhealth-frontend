/** A small flag for a language row: the United States' or the United Kingdom's, simplified. */
export function FlagIcon({ country }: { country: "us" | "gb" }) {
  return (
    <svg
      viewBox="0 0 20 14"
      aria-hidden
      className="h-3.5 w-5 shrink-0 overflow-hidden rounded-xs ring-1 ring-line"
    >
      {country === "us" ? (
        <>
          <rect width="20" height="14" className="fill-white" />
          {[0, 2, 4, 6, 8, 10, 12].map((y) => (
            <rect key={y} y={y} width="20" height="1" className="fill-error-500" />
          ))}
          <rect width="9" height="7" className="fill-info-700" />
        </>
      ) : (
        <>
          <rect width="20" height="14" className="fill-info-700" />
          <path d="M0 0 20 14M20 0 0 14" strokeWidth="2.8" className="stroke-white" />
          <path d="M0 0 20 14M20 0 0 14" strokeWidth="1" className="stroke-error-500" />
          <path d="M10 0v14M0 7h20" strokeWidth="4.2" className="stroke-white" />
          <path d="M10 0v14M0 7h20" strokeWidth="2.4" className="stroke-error-500" />
        </>
      )}
    </svg>
  );
}
