/**
 * Pure share helpers. No DOM, no network, no tracking endpoints.
 * Callers pass only what may be shared: for a private letter that is the
 * chosen letter text and its public link, never the sender's identity.
 */

export type ShareUrls = {
  whatsapp: string;
  facebook: string;
  x: string;
  twitter: string;
  telegram: string;
  messenger: string;
  email: string;
};

function enc(value: string): string {
  return encodeURIComponent(value ?? "");
}

/** Collapse share copy to a single line so story apps never repeat it. */
export function singleLineShareText(text: string): string {
  const seen = new Set<string>();
  const parts: string[] = [];
  for (const raw of (text ?? "").split(/\n+/)) {
    const part = raw.replace(/\s+/g, " ").trim();
    if (part && !seen.has(part)) {
      seen.add(part);
      parts.push(part);
    }
  }
  return parts.join(" ");
}

/**
 * One line plus link only. The title already lives in the link preview
 * card, so adding it to the message made WhatsApp stories show the
 * username and invitation twice.
 */
export function shareMessage(_title: string, text: string, url: string): string {
  const line = singleLineShareText(text);
  const link = (url ?? "").trim();
  if (!line) return link;
  if (!link || line.includes(link)) return line;
  return `${line}\n${link}`;
}

/** Profile share title with the username appearing at most once. */
export function profileShareTitle(displayName: string | null | undefined, username: string): string {
  const cleanUsername = (username ?? "").trim().replace(/^@/, "");
  const name = singleLineShareText(displayName ?? "");
  if (!name || name === cleanUsername || name === `@${cleanUsername}`) {
    return cleanUsername ? `@${cleanUsername}` : "Letter Share";
  }
  return name;
}

/** Single-language profile description, never Bangla plus English repeat. */
export function profileShareDescription(): string {
  return "আমাকে বেনামী চিঠি লিখুন।";
}

export function shareUrls(title: string, text: string, url: string): ShareUrls {
  const safeTitle = title ?? "";
  const safeText = text ?? "";
  const safeUrl = url ?? "";
  const message = shareMessage(safeTitle, safeText, safeUrl);
  const textAndUrl = shareMessage(safeTitle, safeText, safeUrl);
  const xText = singleLineShareText(safeText);

  const x = `https://twitter.com/intent/tweet?text=${enc(xText)}&url=${enc(safeUrl)}`;

  return {
    whatsapp: `https://wa.me/?text=${enc(message)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${enc(safeUrl)}&quote=${enc(
      singleLineShareText(safeText),
    )}`,
    x,
    twitter: x,
    telegram: `https://t.me/share/url?url=${enc(safeUrl)}&text=${enc(
      singleLineShareText(safeText),
    )}`,
    // Messenger has no public web share endpoint without an app id, so use
    // the app deep link; the copy-link and native share paths cover desktop.
    messenger: `fb-messenger://share/?link=${enc(safeUrl)}`,
    email: `mailto:?subject=${enc(safeTitle)}&body=${enc(textAndUrl)}`,
  };
}

/** Resolve a possibly-relative share url against an origin (browser side). */
export function absoluteShareUrl(url: string, origin?: string): string {
  if (!url) return origin ?? "";
  if (/^https?:\/\//i.test(url)) return url;
  if (!origin) return url;
  try {
    return new URL(url, origin).toString();
  } catch {
    return url;
  }
}

/** Trim card text to a readable length without cutting a word in half. */
export function truncateForCard(text: string, maxChars = 420): string {
  const clean = (text ?? "").trim();
  if (clean.length <= maxChars) return clean;
  const cut = clean.slice(0, maxChars);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > maxChars * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

export function storyCardFilename(): string {
  return "letter-share-story.png";
}

export function linkCardFilename(): string {
  return "letter-share-link-card.png";
}
