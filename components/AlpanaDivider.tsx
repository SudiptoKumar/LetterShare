type AlpanaDividerProps = {
  color?: string;
  className?: string;
};

/**
 * Thin repeating Alpana geometric border: diamond, dot, petal, dot.
 * Drawn as one SVG pattern so it stays crisp at any width.
 */
export function AlpanaDivider({ color = "#A5232C", className }: AlpanaDividerProps) {
  return (
    <svg
      className={className}
      width="100%"
      height="14"
      aria-hidden="true"
      focusable="false"
      style={{ display: "block" }}
      preserveAspectRatio="none"
    >
      <defs>
        <pattern id="alpana-motif" width="48" height="14" patternUnits="userSpaceOnUse">
          <path
            d="M12 2 L19 7 L12 12 L5 7 Z"
            fill="none"
            stroke={color}
            strokeWidth="1.4" strokeDasharray="120" style={{animation:"alpanaDraw .6s ease both"}}
          />
          <circle cx="12" cy="7" r="1.6" fill={color} />
          <circle cx="26" cy="7" r="1.3" fill={color} opacity="0.65" />
          <path
            d="M36 2.5 C39.5 4.5 39.5 9.5 36 11.5 C32.5 9.5 32.5 4.5 36 2.5 Z"
            fill="none"
            stroke={color}
            strokeWidth="1.3"
            opacity="0.8"
          />
          <circle cx="45" cy="7" r="1.3" fill={color} opacity="0.65" />
        </pattern>
      </defs>
      <rect width="100%" height="14" fill="url(#alpana-motif)" />
    </svg>
  );
}

export default AlpanaDivider;
