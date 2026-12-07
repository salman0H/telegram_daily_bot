/**
 * Minimal editorial "S" monogram on a clean solid monochrome tile.
 */
export function BrandLogo({ size = 38 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="brand-emblem"
    >
      <rect width="48" height="48" rx="13" fill="var(--accent-mark)" />
      <text
        x="24"
        y="33"
        textAnchor="middle"
        fill="var(--ink-on-accent)"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontWeight="700"
        fontSize="29"
        letterSpacing="-0.5"
      >
        S
      </text>
    </svg>
  );
}
