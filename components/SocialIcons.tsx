type Props = { size?: number };

const base = (size: number) => ({
  width: size, height: size, viewBox: "0 0 24 24",
  "aria-hidden": true, focusable: false,
  style: { display: "block", flex: "none" } as const,
});

export function WhatsAppIcon({ size = 22 }: Props) {
  return (
    <svg {...base(size)} fill="#25D366">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.2 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.3 1.5 2.6 1.6.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2.1 1c.3.2.5.3.6.4 0 .1 0 .7-.2 1.2Z" />
    </svg>
  );
}

export function FacebookIcon({ size = 22 }: Props) {
  return (
    <svg {...base(size)} fill="#1877F2">
      <path d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.4v7A10 10 0 0 0 22 12Z" />
    </svg>
  );
}

export function InstagramIcon({ size = 22 }: Props) {
  return (
    <svg {...base(size)} fill="none" stroke="#E1306C" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.8" r="1.1" fill="#E1306C" stroke="none" />
    </svg>
  );
}

export function XIcon({ size = 22 }: Props) {
  return (
    <svg {...base(size)} fill="currentColor">
      <path d="M17.8 3h3l-6.7 7.7L22 21h-6.2l-4.8-6.3L5.4 21h-3l7.2-8.2L2 3h6.4l4.4 5.8L17.8 3Zm-1.1 16.1h1.7L7.4 4.8H5.6l11.1 14.3Z" />
    </svg>
  );
}

export function TelegramIcon({ size = 22 }: Props) {
  return (
    <svg {...base(size)} fill="#229ED9">
      <path d="M21.9 4.4 19 19.1c-.2 1-.8 1.2-1.7.8l-4.6-3.4-2.2 2.1c-.2.2-.4.4-.9.4l.3-4.7L18.4 7c.4-.3-.1-.5-.6-.2L7.3 13.4 2.8 12c-1-.3-1-1 .2-1.4l17.7-6.8c.8-.3 1.5.2 1.2.6Z" />
    </svg>
  );
}

export function MessengerIcon({ size = 22 }: Props) {
  return (
    <svg {...base(size)} fill="#0084FF">
      <path d="M12 2C6.4 2 2 6.1 2 11.2c0 2.9 1.4 5.4 3.7 7.1V22l3.4-1.9c.9.3 1.9.4 2.9.4 5.6 0 10-4.1 10-9.2S17.6 2 12 2Zm1.1 12.5-2.6-2.7-5 2.7 5.5-5.8 2.6 2.7 4.9-2.7-5.4 5.8Z" />
    </svg>
  );
}
