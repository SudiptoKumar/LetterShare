import Link from "next/link";
import type { Lang } from "@/lib/i18n";
import { resolveTheme, type LetterTheme, type ThemeId } from "@/lib/themes";

type LetterCardProps = {
  href: string;
  subject?: string;
  excerpt?: string;
  senderLabel?: string;
  dateLabel?: string;
  unread?: boolean;
  theme?: ThemeId | LetterTheme;
  lang?: Lang;
};

/** One row in mailbox / feed lists. Paper accent stripe, unread dot. */
export function LetterCard({
  href,
  subject,
  excerpt,
  senderLabel,
  dateLabel,
  unread = false,
  theme: themeProp,
  lang = "bn",
}: LetterCardProps) {
  const theme = themeProp ? resolveTheme(themeProp) : null;
  return (
    <Link
      href={href}
      className="letter-card"
      data-unread={unread}
      lang={lang}
      style={theme ? { borderLeftColor: theme.accent } : undefined}
    >
      <span className="row" style={{ justifyContent: "space-between", flexWrap: "nowrap" }}>
        <span className="letter-card-title">{subject || (lang === "bn" ? "চিঠি" : "A letter")}</span>
        {unread ? <span className="unread-dot" aria-label={lang === "bn" ? "না-পড়া" : "Unread"} /> : null}
      </span>
      {excerpt ? <span className="letter-card-excerpt">{excerpt}</span> : null}
      {senderLabel || dateLabel ? (
        <span className="small muted row" style={{ gap: 8 }}>
          {senderLabel ? <span>{senderLabel}</span> : null}
          {senderLabel && dateLabel ? <span aria-hidden="true">·</span> : null}
          {dateLabel ? <span>{dateLabel}</span> : null}
        </span>
      ) : null}
    </Link>
  );
}

export default LetterCard;
