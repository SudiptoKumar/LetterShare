type WaxSealProps = {
  size?: number;
  color?: string;
  className?: string;
};

/** Deep-red wax seal with a floral Alpana motif pressed into it. */
export function WaxSeal({ size = 72, color = "#A5232C", className }: WaxSealProps) {
  
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
      style={{ display: "block", filter: "drop-shadow(0 3px 5px rgba(70,32,24,0.35))" }}
    >
      {/* Irregular wax edge */}
      <path
        d="M50 4 C58 3 64 8 71 11 C79 14 86 20 90 28 C94 36 93 44 95 52 C97 61 93 69 89 76 C85 84 78 89 70 92 C62 95 55 97 47 96 C39 95 32 92 25 88 C17 84 11 77 8 69 C5 61 6 53 4 45 C2 37 6 29 11 23 C16 16 23 12 31 9 C38 6 43 5 50 4 Z"
        fill={color}
      />
      <circle cx="50" cy="50" r="36" fill="none" stroke="rgba(255,248,233,0.5)" strokeWidth="1.6" />
      <circle cx="50" cy="50" r="31" fill="none" stroke="rgba(0,0,0,0.18)" strokeWidth="1.2" />
      {/* Cream Alpana lotus pressed into the wax */}
      <g fill="none" stroke="#FFF8E9" strokeWidth="2.4" strokeLinejoin="round">
        <path d="M50 26 C57 37, 57 49, 50 58 C43 49, 43 37, 50 26 Z" />
        <path d="M30 37 C41 40, 48 48, 50 58 C39 57, 32 49, 30 37 Z" />
        <path d="M70 37 C59 40, 52 48, 50 58 C61 57, 68 49, 70 37 Z" />
        <path d="M28 64 C39 71, 61 71, 72 64" stroke="#D9A05B" strokeLinecap="round" />
      </g>
      <circle cx="50" cy="52" r="2.4" fill="#D9A05B" />
      {/* Wax highlight */}
      <ellipse cx="34" cy="28" rx="12" ry="6" fill="rgba(255,255,255,0.16)" transform="rotate(-28 34 28)" />
    </svg>
  );
}

export default WaxSeal;
