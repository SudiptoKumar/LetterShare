import type { CSSProperties, ReactNode } from "react";
import type { Lang } from "@/lib/i18n";
import { resolveTheme, type LetterTheme, type ThemeId } from "@/lib/themes";
import { StampImage } from "./StampPicker";
import { JuteThreadDivider, RegisteredLabel, RubberDateStamp } from "./Postcard";

type LetterPaperProps = {
  theme: ThemeId | LetterTheme;
  subject?: string;
  salutation?: string | null;
  body?: string;
  /** Shown as sign-off only when provided. Never invent a sender. */
  senderName?: string;
  signOff?: string | null;
  lang?: Lang;
  dateLabel?: string;
  /** Compact preview size (template collection, cards). */
  compact?: boolean;
  /** Blinking cursor after the body text (writing replay). */
  replayCursor?: boolean;
  /** Exact replay caret: field + character position inside that field. */
  replayCaret?: { field: "body" | "subject" | "salutation"; pos: number } | null;
  stampId?: string | null;
  /** Optional additional stamps, kept in a tidy row at the same postal corner. */
  stampIds?: string[];
  children?: ReactNode;
};

function Motif({ theme }: { theme: LetterTheme }) {
  const { id, accent, border } = theme;
  const common = {
    className: "letter-motif letter-motif-corner",
    width: 54,
    height: 54,
    viewBox: "0 0 54 54",
    "aria-hidden": true,
    focusable: false,
  } as const;

  switch (id) {
    case "alpana":
    case "classic":
    case "thanks":
      return (
        <svg {...common}>
          <g fill="none" stroke={accent} strokeWidth="1.5">
            <path d="M27 6 L40 27 L27 48 L14 27 Z" />
            <path d="M27 14 L34 27 L27 40 L20 27 Z" opacity="0.6" />
          </g>
          <circle cx="27" cy="27" r="3" fill={accent} />
          <circle cx="27" cy="6" r="2" fill={accent} />
          <circle cx="48" cy="27" r="2" fill={accent} opacity="0.7" />
          <circle cx="27" cy="48" r="2" fill={accent} opacity="0.7" />
          <circle cx="6" cy="27" r="2" fill={accent} opacity="0.7" />
        </svg>
      );
    case "shapla":
    case "cream":
      return (
        <svg {...common}>
          <g fill="none" stroke={accent} strokeWidth="1.7" strokeLinejoin="round">
            <path d="M27 8 C32 17 32 25 27 31 C22 25 22 17 27 8 Z" fill="#FFFFFF" fillOpacity="0.75" />
            <path d="M13 16 C21 18 25 24 27 31 C19 30 13 24 13 16 Z" fill="#FFFFFF" fillOpacity="0.6" />
            <path d="M41 16 C33 18 29 24 27 31 C35 30 41 24 41 16 Z" fill="#FFFFFF" fillOpacity="0.6" />
            <path d="M8 38 C17 44 37 44 46 38 C40 48 14 48 8 38 Z" fill={accent} fillOpacity="0.2" />
          </g>
          <circle cx="27" cy="29" r="2.6" fill="#D9A05B" />
        </svg>
      );
    case "monsoon":
    case "sorry":
      return (
        <svg {...common}>
          <g stroke={accent} strokeWidth="1.8" strokeLinecap="round" opacity="0.8">
            <path d="M14 10 L10 24" />
            <path d="M27 8 L23 22" />
            <path d="M40 10 L36 24" />
            <path d="M20 28 L16 42" />
            <path d="M34 28 L30 42" />
          </g>
          <path d="M8 48 C16 44 24 52 32 48 C38 45 43 48 47 47" fill="none" stroke={border} strokeWidth="2" />
        </svg>
      );
    case "midnight":
      return (
        <svg {...common}>
          <path
            d="M38 8 A20 20 0 1 0 38 46 A16 16 0 1 1 38 8 Z"
            fill={accent}
            opacity="0.9"
          />
          <circle cx="42" cy="14" r="1.8" fill={accent} />
          <circle cx="47" cy="26" r="1.4" fill={accent} opacity="0.8" />
          <circle cx="40" cy="40" r="1.5" fill={accent} opacity="0.7" />
        </svg>
      );
    case "love":
      return (
        <svg {...common}>
          <path
            d="M27 45 C10 33 7 22 13 14 C18 7 27 9 27 17 C27 9 36 7 41 14 C47 22 44 33 27 45 Z"
            fill="none"
            stroke={accent}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="27" cy="27" r="2.4" fill={accent} />
        </svg>
      );
    case "eid":
      return (
        <svg {...common}>
          <path d="M36 7 A19 19 0 1 0 36 47 A15 15 0 1 1 36 7 Z" fill={accent} />
          <path
            d="M42 12 L44 18 L50 18 L45.5 21.5 L47 27 L42 23.5 L37 27 L38.5 21.5 L34 18 L40 18 Z"
            fill="#D9A05B"
          />
        </svg>
      );
    case "birthday":
    case "congrats":
      return (
        <svg {...common}>
          <g fill={accent}>
            <circle cx="12" cy="14" r="3" />
            <circle cx="28" cy="9" r="2.4" opacity="0.75" />
            <circle cx="43" cy="16" r="3.2" opacity="0.9" />
            <circle cx="18" cy="30" r="2.4" opacity="0.7" />
            <circle cx="36" cy="32" r="2.8" />
            <circle cx="27" cy="45" r="2.4" opacity="0.8" />
            <circle cx="46" cy="42" r="2" opacity="0.65" />
          </g>
          <path d="M8 24 C16 20 20 28 28 24 C36 20 40 26 47 23" fill="none" stroke={border} strokeWidth="2" />
        </svg>
      );
    case "inland":
      // Fold lines of the inland sheet, quiet corner mark only.
      return (
        <svg {...common}>
          <g fill="none" stroke={border} strokeWidth="1.6">
            <path d="M8 18 H46" />
            <path d="M8 27 H46" opacity="0.7" />
            <path d="M8 36 H46" opacity="0.45" />
          </g>
          <circle cx="27" cy="27" r="2.6" fill={accent} opacity="0.8" />
        </svg>
      );
    case "torn":
    case "yellow":
      return (
        <svg {...common}>
          <circle cx="27" cy="27" r="17" fill="none" stroke={accent} strokeWidth="1.4" strokeDasharray="3 4" opacity="0.75" />
          <circle cx="27" cy="27" r="2.6" fill={accent} opacity="0.8" />
        </svg>
      );
    default:
      return null;
  }
}

function EdgeStrip({ theme, position }: { theme: LetterTheme; position: "top" | "bottom" }) {
  if (theme.id !== "airmail") return null;
  const blocks = Array.from({ length: 28 }, (_, i) => i);
  return (
    <svg
      className={`letter-edge-strip letter-edge-${position}`}
      width="100%"
      height="12"
      preserveAspectRatio="none"
      viewBox="0 0 560 12"
      aria-hidden="true"
      focusable="false"
    >
      {blocks.map((i) => (
        <g key={i} opacity="0.95">
          <polygon
            points={`${i * 20 + 10},1.5 ${i * 20 + 16},6 ${i * 20 + 10},10.5 ${i * 20 + 4},6`}
            fill="none"
            stroke="#A5232C"
            strokeWidth="1.4"
          />
          <circle cx={i * 20 + 10} cy="6" r="1.4" fill="#A5232C" />
        </g>
      ))}
    </svg>
  );
}

const RULED_LINES =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='38'%3E%3Cline x1='0' y1='37' x2='8' y2='37' stroke='%23C9D2E0' stroke-width='1'/%3E%3C/svg%3E";

const INLAND_LINES =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='38'%3E%3Cline x1='0' y1='37' x2='8' y2='37' stroke='%23B9CFE0' stroke-width='1'/%3E%3C/svg%3E";

const TORN_CLIP =
  "polygon(1% 0.5%, 12% 0%, 30% 0.6%, 52% 0%, 74% 0.7%, 92% 0.1%, 99.4% 1.2%, 99.8% 18%, 99.2% 42%, 99.9% 66%, 99.3% 88%, 98.8% 99.2%, 84% 99.7%, 60% 99.2%, 38% 99.8%, 16% 99.3%, 1.2% 99.6%, 0.3% 86%, 0.8% 60%, 0.2% 34%, 0.7% 12%)";

function withCaret(text: string, caret: { field: "body" | "subject" | "salutation"; pos: number } | null, field: "body" | "subject" | "salutation") {
  if (!caret || caret.field !== field) return text;
  const pos = Math.max(0, Math.min(text.length, caret.pos));
  return (<>{text.slice(0, pos)}<span className="replay-cursor" aria-hidden="true" />{text.slice(pos)}</>);
}

export function LetterPaper({
  theme: themeProp,
  subject,
  salutation,
  body,
  senderName,
  signOff,
  lang = "bn",
  dateLabel,
  compact = false,
  replayCursor = false,
  replayCaret = null,
  stampId,
  stampIds,
  children,
}: LetterPaperProps) {
  const theme = resolveTheme(themeProp);
  const stamps = Array.from(new Set([...(stampIds ?? []), ...(stampId ? [stampId] : [])].flatMap((value) => String(value).split(/[|,]/)).map((value) => value.trim()).filter(Boolean))).slice(0, 3);

  // Bangla handwriting face for Bangla, Latin handwriting for English.
  const fontClass =
    lang === "en" && theme.fontClass === "font-hand-bn" ? "font-hand-en" : theme.fontClass;

  const style = {
    "--letter-paper": theme.paper,
    "--letter-ink": theme.ink,
    "--letter-accent": theme.accent,
    "--letter-border": theme.border,
    ...(theme.id === "ruled"
      ? { backgroundImage: `url("${RULED_LINES}")`, backgroundPosition: "0 18px" }
      : null),
    ...(theme.id === "inland"
      ? { backgroundImage: `url("${INLAND_LINES}")`, backgroundPosition: "0 18px" }
      : null),
    ...(theme.id === "torn" ? { clipPath: TORN_CLIP, borderRadius: 0 } : null),
  } as CSSProperties;

  const stampSize = compact ? (stamps.length > 2 ? 30 : stamps.length > 1 ? 36 : 44) : (stamps.length > 2 ? 48 : stamps.length > 1 ? 58 : 76);
  const stampReserve = stamps.length ? stamps.length * stampSize + (stamps.length - 1) * 5 + 12 : 0;

  const paper = (
    <article
      className={`letter-paper${compact ? " letter-paper-compact" : ""}`}
      style={style}
      lang={lang}
      data-theme-id={theme.id}
    >
      <EdgeStrip theme={theme} position="top" />
      {stamps.length > 0 || compact ? null : <Motif theme={theme} />}
      {stamps.length > 0 ? (
        <span className={`letter-stamp-wrap${stamps.length > 1 ? " letter-stamp-wrap-multiple" : ""}`} style={{ position: "absolute", top: compact ? 8 : 14, right: compact ? 8 : 16, zIndex: 2 }}>
          {stamps.map((id, index) => (
            <span className="letter-stamp-item" key={`${id}-${index}`}>
              <StampImage stampId={id} size={stampSize} lang={lang} />
            </span>
          ))}
        </span>
      ) : null}

      {theme.id === "inland" && !compact ? (
        <div className="inland-head">
          <RegisteredLabel lang={lang} />
          <RubberDateStamp dateLabel={dateLabel} lang={lang} />
        </div>
      ) : dateLabel ? (
        <p className="letter-date">{dateLabel}</p>
      ) : null}

      {subject || replayCaret?.field === "subject" ? (
        <h3 className={`letter-subject ${fontClass}`} style={{ color: theme.accent, paddingRight: stamps.length ? stampReserve : undefined, minHeight: stamps.length ? stampSize : undefined }}>
          {withCaret(subject || "", replayCaret, "subject")}
        </h3>
      ) : null}

      {salutation || replayCaret?.field === "salutation" ? (
        <p className={`letter-salutation ${fontClass}`} style={stamps.length && !subject ? { paddingRight: stampReserve } : undefined}>
          {withCaret(salutation || "", replayCaret, "salutation")}
        </p>
      ) : null}

      {body || replayCursor || replayCaret ? (
        <p className={`letter-body ${fontClass}`} style={stamps.length && !subject ? { paddingRight: stampReserve } : undefined}>
          {replayCaret ? withCaret(body || "", replayCaret, "body") : body}
          {!replayCaret && replayCursor ? <span className="replay-cursor" aria-hidden="true" /> : null}
        </p>
      ) : null}

      {children}

      {signOff ? (
        <p className={`letter-signoff ${fontClass}`} style={{ whiteSpace: "pre-line" }}>{signOff}</p>
      ) : senderName ? (
        <p className={`letter-signoff ${fontClass}`}>
          {lang === "bn" ? "ভালোবাসায়," : "With love,"}
          <br />
          {senderName}
        </p>
      ) : null}

      {theme.id === "inland" && !compact ? <JuteThreadDivider /> : null}
      <EdgeStrip theme={theme} position="bottom" />
    </article>
  );

  if (theme.id === "torn" && !compact) {
    return (
      <div className="letter-paper-wrap">
        <span className="letter-tape letter-tape-tl" aria-hidden="true" />
        <span className="letter-tape letter-tape-tr" aria-hidden="true" />
        {paper}
        <span className="letter-tape letter-tape-bl" aria-hidden="true" />
      </div>
    );
  }
  return paper;
}

export default LetterPaper;
