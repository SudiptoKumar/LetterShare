type StampProps = {
  size?: number;
  accent?: string;
  className?: string;
  /** Bengali-numeral denomination, top corner. */
  denomination?: string;
};

/** Small postage stamp with perforated edge and a shapla (water lily). */
export function Stamp({ size = 64, accent = "#A5232C", className, denomination = "১০" }: StampProps) {
  const width = size;
  const height = size * 1.22;
  return (
    <svg
      className={className}
      width={width}
      height={height}
      viewBox="0 0 64 78"
      aria-hidden="true"
      focusable="false"
      style={{ display: "block", transform: "rotate(3deg)" }}
    >
      <rect x="2" y="2" width="60" height="74" rx="2" fill="#FFFCF2" stroke="#C9B183" strokeWidth="1.4" strokeDasharray="3 3" />
      <rect x="7" y="7" width="50" height="56" fill="#FFF3D6" stroke={accent} strokeWidth="1.2" />
      {/* Shapla flower */}
      <g fill="none" stroke={accent} strokeWidth="1.8" strokeLinejoin="round">
        <path d="M32 18 C36 26 36 34 32 40 C28 34 28 26 32 18 Z" fill="#FFFFFF" />
        <path d="M20 26 C27 28 31 33 32 40 C25 39 20 34 20 26 Z" fill="#FFFFFF" opacity="0.85" />
        <path d="M44 26 C37 28 33 33 32 40 C39 39 44 34 44 26 Z" fill="#FFFFFF" opacity="0.85" />
        <path d="M14 44 C22 50 42 50 50 44 C44 54 20 54 14 44 Z" fill={accent} opacity="0.22" />
      </g>
      <circle cx="32" cy="38" r="2.4" fill="#D9A05B" />
      <text x="53" y="16" textAnchor="end" fontSize="8" fontWeight="700" fill="#A5232C">
        {denomination}
      </text>
      <text
        x="32"
        y="71"
        textAnchor="middle"
        fontSize="6.4"
        fontWeight="700"
        letterSpacing="0.6"
        fill="#A5232C"
        fontFamily="Georgia, serif"
      >
        LETTER SHARE
      </text>
    </svg>
  );
}

export default Stamp;
