// Yogie's block logo, traced from the mark printed on the cover of THE MEAN EMCEE.
// Four groups so they can move like spines on a shelf: y, o over g, i, e.
// Slits are cut with the even-odd rule, so the background always shows through.
export const MARK_VIEWBOX = "0 0 197 196";

export const MARK_GROUPS = [
  { id: "y", d: "M0 0H53.5V196H0ZM25.2 0H28V142H25.2ZM0 168.4H28V171.2H0Z" },
  {
    id: "og",
    d: "M57 0H111V97H57ZM82.8 18H85.6V80H82.8ZM57 99.8H111V196H57ZM82.8 116.5H85.6V159H82.8ZM57 177.2H85.6V179H57Z",
  },
  { id: "i", d: "M114 0H139.5V196H114Z" },
  {
    id: "e",
    d: "M142.5 0H197V196H142.5ZM168 25.5H170.8V114H168ZM168 139.8H197V142.4H170.8V171H168Z",
  },
] as const;

type MarkProps = { className?: string; title?: string };

export function Mark({ className, title }: MarkProps) {
  return (
    <svg
      className={className}
      viewBox={MARK_VIEWBOX}
      fill="currentColor"
      fillRule="evenodd"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {MARK_GROUPS.map((g) => (
        <path key={g.id} data-mark={g.id} d={g.d} />
      ))}
    </svg>
  );
}
