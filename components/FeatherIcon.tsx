type FeatherIconProps = { size?: number; className?: string };

export function FeatherIcon({ size = 22, className }: FeatherIconProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M20.4 3.6C14 3.7 8.9 7.1 6.9 12.2c-.8 2-.9 4.2-.8 6.1 2-.2 4.2-.7 5.9-1.8 4.4-2.7 7.2-7.8 8.4-12.9Z" />
      <path d="M20.4 3.6c-4.9 1.5-9.4 5-12.8 10.4" />
      <path d="m7.3 14.1 2.5 2.1" />
      <path d="m10.1 10.8 2.7 2.2" />
      <path d="m13.3 7.8 2.4 2" />
      <path d="M6.9 18.3 3.5 21.5" />
    </svg>
  );
}

export default FeatherIcon;
