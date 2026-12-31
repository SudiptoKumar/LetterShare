type DoodleProps = { size?: number; className?: string };

const base = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: "0 0 64 64",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  className,
  "aria-hidden": true,
  focusable: false,
});

/** Alpana lotus, hand-drawn line style. */
export function LotusDoodle({ size = 48, className }: DoodleProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M32 12 C38 20 38 30 32 38 C26 30 26 20 32 12 Z" />
      <path d="M14 22 C23 24 29 30 30 40 C21 39 15 33 14 22 Z" />
      <path d="M50 22 C41 24 35 30 34 40 C43 39 49 33 50 22 Z" />
      <path d="M10 44 C20 52 44 52 54 44 C46 56 18 56 10 44 Z" />
      <circle cx="32" cy="27" r="2" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Kolka paisley curl. */
export function PaisleyDoodle({ size = 48, className }: DoodleProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M42 8 C24 12 14 26 16 40 C18 53 30 60 41 56 C51 52 54 41 48 34 C43 28 34 29 31 35 C28 41 33 46 38 44" />
      <path d="M42 8 C44 16 42 22 37 27" />
      <circle cx="27" cy="45" r="2" fill="currentColor" stroke="none" />
      <circle cx="48" cy="18" r="1.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Shapla (water lily) with leaf. */
export function ShaplaDoodle({ size = 48, className }: DoodleProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M32 10 C37 17 37 25 32 31 C27 25 27 17 32 10 Z" />
      <path d="M18 16 C25 18 29 24 29 32 C22 31 18 25 18 16 Z" />
      <path d="M46 16 C39 18 35 24 35 32 C42 31 46 25 46 16 Z" />
      <path d="M8 42 C18 36 28 44 38 38 C46 34 52 38 56 42" />
      <path d="M12 52 C22 46 32 54 42 48 C47 45 51 47 54 50" opacity="0.65" />
    </svg>
  );
}

/** River boat with sail. */
export function BoatDoodle({ size = 48, className }: DoodleProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M32 8 L32 38" />
      <path d="M32 10 C42 16 46 26 44 36 L32 36" />
      <path d="M32 16 C25 21 22 28 23 36 L32 36" opacity="0.75" />
      <path d="M8 42 C16 50 48 50 56 42 L50 52 C40 57 24 57 14 52 Z" />
      <path d="M14 60 C22 56 30 62 38 58 C43 56 47 57 50 59" opacity="0.65" />
    </svg>
  );
}

/** Paddy sheaf. */
export function PaddyDoodle({ size = 48, className }: DoodleProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M32 58 C32 42 32 28 32 14" />
      <path d="M32 22 C25 20 20 14 19 7 C26 8 31 13 32 22 Z" />
      <path d="M32 22 C39 20 44 14 45 7 C38 8 33 13 32 22 Z" />
      <path d="M32 34 C24 33 18 28 16 20 C24 20 30 25 32 34 Z" />
      <path d="M32 34 C40 33 46 28 48 20 C40 20 34 25 32 34 Z" />
      <path d="M24 58 C27 52 37 52 40 58" />
    </svg>
  );
}

/** Nakshi corner: quarter alpana for card corners. */
export function NakshiCornerDoodle({ size = 48, className }: DoodleProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M6 58 C6 30 30 6 58 6" />
      <path d="M6 46 C6 26 26 6 46 6" opacity="0.7" />
      <path d="M14 34 C20 34 24 30 24 24 C18 24 14 28 14 34 Z" />
      <circle cx="34" cy="14" r="2" fill="currentColor" stroke="none" />
      <circle cx="14" cy="14" r="1.8" fill="currentColor" stroke="none" />
    </svg>
  );
}
