type IconProps = { size?: number; className?: string };

const base = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.65,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  className,
  "aria-hidden": true,
  focusable: false,
});

/** Bengali red post box with an alpana diamond. */
export function PostBoxMenuIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M5 21V9.5A4.5 4.5 0 0 1 9.5 5h5A4.5 4.5 0 0 1 19 9.5V21" />
      <path d="M3.5 21h17M7.5 10.5h9" />
      <path d="m12 13.2 2.2 2.3-2.2 2.3-2.2-2.3Z" />
      <circle cx="12" cy="15.5" r=".7" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Nakshi-stitched open letter pages for the public feed. */
export function NakshiFeedMenuIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 6.2C10.3 4.7 7.7 4.2 4.5 4.8v13.7c3.2-.6 5.8-.1 7.5 1.4 1.7-1.5 4.3-2 7.5-1.4V4.8c-3.2-.6-5.8-.1-7.5 1.4Z" />
      <path d="M12 6.2v13.7" />
      <path d="M7 8.2c1.2-.1 2.2.1 3 .7M7 11.2c1.2-.1 2.2.1 3 .7M14 8.9c.8-.6 1.8-.8 3-.7M14 11.9c.8-.6 1.8-.8 3-.7" strokeDasharray="1.6 1.7" />
    </svg>
  );
}

/** Two neighbours under a shapla, for people. */
export function ShaplaPeopleMenuIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 3.2c1.2 1.7 1.2 3.4 0 4.8-1.2-1.4-1.2-3.1 0-4.8Z" />
      <path d="M7.8 5.4c1.9.5 3 1.7 3.2 3.4-1.8-.2-3-1.4-3.2-3.4ZM16.2 5.4c-.2 2-1.4 3.2-3.2 3.4.2-1.7 1.3-2.9 3.2-3.4Z" />
      <circle cx="8.2" cy="12.2" r="2.3" />
      <circle cx="15.8" cy="12.2" r="2.3" />
      <path d="M3.8 20.2c.5-2.7 2.1-4.1 4.4-4.1s3.9 1.4 4.4 4.1M11.4 20.2c.5-2.7 2.1-4.1 4.4-4.1s3.9 1.4 4.4 4.1" />
    </svg>
  );
}

/** Kolka paisley speech leaf for messages. */
export function PaisleyMessageMenuIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M17.8 3.8C11.5 4.9 6.7 8.9 6 14.2c-.5 3.7 2 6.5 5.4 6.8L7 21.5l4.9-1.1c4.5-.4 7.8-3.5 8.3-7.7.4-3.9-1-7-2.4-8.9Z" />
      <path d="M17.8 3.8c.3 2-.3 3.8-1.6 5.2" />
      <path d="M9.2 12.2h6.4M9.6 15.4h4.8" />
      <circle cx="9" cy="8.8" r=".7" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Perforated postage stamp with a shapla. */
export function ShaplaStampMenuIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M6 3.5h12M6 20.5h12M4.5 6v12M19.5 6v12" strokeDasharray="2 2.2" />
      <rect x="6" y="5" width="12" height="14" rx="1" />
      <path d="M12 8c1.1 1.4 1.1 2.8 0 4-1.1-1.2-1.1-2.6 0-4Z" />
      <path d="M8.4 9.4c1.5.4 2.4 1.3 2.6 2.7-1.5-.2-2.4-1.1-2.6-2.7ZM15.6 9.4c-.2 1.6-1.1 2.5-2.6 2.7.2-1.4 1.1-2.3 2.6-2.7ZM8 16.2c1.4-.8 2.7.5 4-.2 1.3.7 2.6-.6 4 .2" />
    </svg>
  );
}

/** Alpana sun wheel for settings. */
export function AlpanaSettingsMenuIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 3.2c1.1 1.5 1.1 3 0 4.3-1.1-1.3-1.1-2.8 0-4.3ZM12 20.8c-1.1-1.5-1.1-3 0-4.3 1.1 1.3 1.1 2.8 0 4.3ZM3.2 12c1.5-1.1 3-1.1 4.3 0-1.3 1.1-2.8 1.1-4.3 0ZM20.8 12c-1.5 1.1-3 1.1-4.3 0 1.3-1.1 2.8-1.1 4.3 0ZM5.8 5.8c1.8.2 3 1.1 3.6 2.6C7.9 8.2 6.6 7.4 5.8 5.8ZM18.2 18.2c-1.8-.2-3-1.1-3.6-2.6 1.5.2 2.8 1 3.6 2.6ZM18.2 5.8c-.8 1.6-2.1 2.4-3.6 2.6.6-1.5 1.8-2.4 3.6-2.6ZM5.8 18.2c.8-1.6 2.1-2.4 3.6-2.6-.6 1.5-1.8 2.4-3.6 2.6Z" />
      <circle cx="12" cy="12" r=".8" fill="currentColor" stroke="none" />
    </svg>
  );
}
