"use client";
import QRCode from "qrcode";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  ImageDown,
  MoreHorizontal,
  QrCode,
  RectangleVertical,
} from "lucide-react";
import { PostBoxMenuIcon } from "./BengaliMenuIcons";
import {
  FacebookIcon, InstagramIcon, MessengerIcon, TelegramIcon, WhatsAppIcon, XIcon,
} from "./SocialIcons";
import { useLang, type Lang } from "@/lib/i18n";
import {
  absoluteShareUrl,
  linkCardFilename,
  shareUrls,
  singleLineShareText,
  storyCardFilename,
  truncateForCard,
} from "@/lib/share";
import { getStamp } from "@/lib/stamps";
import { presetAvatar } from "@/lib/avatars";
import { AvatarDisplay } from "./PresetAvatar";
import { resolveTheme, type LetterTheme, type ThemeId } from "@/lib/themes";
import { canonicalOrigin } from "@/lib/site";

type ShareSheetProps = {
  title: string;
  /** Text that may be shared. For private letters this must never contain sender identity. */
  text: string;
  url: string;
  lang?: Lang;
  /** Letter text drawn on the story card. Defaults to `text`. */
  cardText?: string;
  theme?: ThemeId | LetterTheme;
  stampId?: string | null;
  /** Profile identity for mailbox shares only. Never set for private letters. */
  username?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  avatarId?: string | null;
  /** Lets a parent button (e.g. mailbox "QR") trigger the QR link-card download. */
  actionsRef?: { current: { downloadLinkCard: () => void } | null };
  /** Fired only on an actual share: native completed, copy succeeded,
   *  channel chosen, or share card downloaded. Never on sheet open. */
  onShared?: (channel: string) => void;
};

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    if (!paragraph.trim()) {
      lines.push("");
      continue;
    }
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      const trial = line ? `${line} ${word}` : word;
      if (ctx.measureText(trial).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = trial;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

function drawAlpanaRow(
  ctx: CanvasRenderingContext2D,
  y: number,
  width: number,
  color: string,
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3;
  const step = 96;
  for (let x = step / 2; x < width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, y - 18);
    ctx.lineTo(x + 24, y);
    ctx.lineTo(x, y + 18);
    ctx.lineTo(x - 24, y);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + step / 2, y, 4, 0, Math.PI * 2);
    ctx.globalAlpha = 0.6;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

let logoImg: Promise<HTMLImageElement> | null = null;
function loadLogo(): Promise<HTMLImageElement> {
  if (!logoImg) logoImg = new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = "/logo-primary-transparent.png"; });
  return logoImg;
}
export interface ShareIdentity { username?: string | null; bio?: string | null; avatarUrl?: string | null; avatarId?: string | null }
async function drawAvatarCircle(ctx: CanvasRenderingContext2D, identity: ShareIdentity | undefined, cx: number, cy: number, r: number): Promise<boolean> {
  const src = identity?.avatarUrl || presetAvatar(identity?.avatarId)?.src;
  if (!src) return false;
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    const side = Math.min(img.naturalWidth || r * 2, img.naturalHeight || r * 2);
    ctx.drawImage(img, ((img.naturalWidth || side) - side) / 2, ((img.naturalHeight || side) - side) / 2, side, side, cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
    ctx.save(); ctx.strokeStyle = "#A5232C"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    return true;
  } catch { return false; }
}
/** Karn supplied logo kit mark on share cards, exact file, no redraw. */
let currentStampId: string | null = null;
async function drawStampAndPostmark(ctx: CanvasRenderingContext2D, x: number, y: number, _accent: string) {
  const stamp = getStamp(currentStampId);
  if (stamp) {
    try {
      const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = stamp.image; });
      ctx.save(); ctx.fillStyle = "#FFFCF2"; ctx.fillRect(x - 6, y - 6, 202, 172);
      ctx.strokeStyle = "#C9B183"; ctx.setLineDash([6, 5]); ctx.strokeRect(x - 6, y - 6, 202, 172); ctx.restore();
      ctx.drawImage(img, x, y, 190, 160);
      ctx.save(); ctx.strokeStyle = "rgba(41,36,33,.5)"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x + 18, y + 132, 52, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      return;
    } catch { /* fall back to logo */ }
  }
  try { const img = await loadLogo(); ctx.drawImage(img, x, y, 190, 160); } catch { /* card still valid without logo */ }
}
async function drawStoryCard(
  props: Required<Pick<ShareSheetProps, "title" | "url">> & {
    cardText: string;
    theme: LetterTheme;
    lang: Lang;
    identity?: ShareIdentity;
  },
): Promise<Blob> {
  const { title, url, cardText, theme, lang, identity } = props;
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");

  try {
    await document.fonts.ready;
  } catch {
    // Fallback fonts still render.
  }

  // Paper
  ctx.fillStyle = theme.paper;
  ctx.fillRect(0, 0, W, H);

  // Double frame
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, W - 96, H - 96);
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(72, 72, W - 144, H - 144);

  drawAlpanaRow(ctx, 150, W, theme.accent);
  await drawStampAndPostmark(ctx, W - 250, 190, theme.accent);

  ctx.textAlign = "center";
  ctx.fillStyle = theme.accent;
  ctx.font =
    lang === "bn"
      ? "700 54px 'Noto Serif Bengali', 'Hind Siliguri', serif"
      : "700 54px 'Playfair Display', Georgia, serif";
  const hasAvatar = await drawAvatarCircle(ctx, identity, W / 2, 330, 92);
  const titleLines = wrapLines(ctx, title, W - 260).slice(0, 3);
  let y = hasAvatar ? 520 : 300;
  for (const line of titleLines) {
    ctx.fillText(line, W / 2, y);
    y += 76;
  }

  if (identity?.username) {
    ctx.fillStyle = theme.ink; ctx.globalAlpha = 0.75;
    ctx.font = "600 42px Inter, sans-serif";
    ctx.fillText(`@${identity.username}`, W / 2, y + 6);
    ctx.globalAlpha = 1; y += 64;
  }
  // Letter body in handwriting (profile bio when sharing a mailbox)
  ctx.fillStyle = theme.ink;
  ctx.font =
    lang === "bn"
      ? "58px 'Galada', 'Hind Siliguri', cursive"
      : "64px 'Caveat', cursive";
  const bodyLines = wrapLines(ctx, truncateForCard(identity?.bio?.trim() || cardText, 520), W - 280).slice(0, 13);
  y += 70;
  for (const line of bodyLines) {
    if (line) ctx.fillText(line, W / 2, y);
    y += 96;
  }

  // Footer: brand + link (no sender identity, ever)
  drawAlpanaRow(ctx, H - 330, W, theme.accent);
  ctx.fillStyle = theme.accent;
  ctx.font = "700 52px 'Playfair Display', Georgia, serif";
  ctx.fillText("Letter Share", W / 2, H - 230);
  ctx.fillStyle = theme.ink;
  ctx.font =
    lang === "bn"
      ? "600 40px 'Hind Siliguri', sans-serif"
      : "600 40px Inter, sans-serif";
  ctx.fillText(lang === "bn" ? "বেনামী চিঠি পান" : "get anonymous letters", W / 2, H - 165);
  ctx.font = "500 34px Inter, sans-serif";
  ctx.globalAlpha = 0.8;
  const urlLines = wrapLines(ctx, url.replace(/^https?:\/\//, ""), W - 240).slice(0, 2);
  let urlY = H - 105;
  for (const line of urlLines) {
    ctx.fillText(line, W / 2, urlY);
    urlY += 44;
  }
  ctx.globalAlpha = 1;

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not create image"))),
      "image/png",
    );
  });
}


/** Story card (1080x1920) over a user photo or a dark backdrop.
 *  Branding only: never any sender identity. */
async function drawStoryCardOnBackground(
  props: Required<Pick<ShareSheetProps, "title" | "url">> & {
    cardText: string;
    theme: LetterTheme;
    lang: Lang;
    background: "dark" | HTMLImageElement;
  stampId?: string | null;
  /** Profile identity for mailbox shares only. Never set for private letters. */
  username?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  avatarId?: string | null;
  },
): Promise<Blob> {
  const { title, url, cardText, theme, lang, background } = props;
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  try { await document.fonts.ready; } catch { /* fallback fonts */ }

  if (background === "dark") {
    ctx.fillStyle = "#211a16";
    ctx.fillRect(0, 0, W, H);
    drawAlpanaRow(ctx, 130, W, "#c9b183");
    drawAlpanaRow(ctx, H - 130, W, "#c9b183");
  } else {
    const scale = Math.max(W / background.naturalWidth, H / background.naturalHeight);
    const dw = background.naturalWidth * scale;
    const dh = background.naturalHeight * scale;
    ctx.drawImage(background, (W - dw) / 2, (H - dh) / 2, dw, dh);
    ctx.fillStyle = "rgba(24, 17, 13, 0.45)";
    ctx.fillRect(0, 0, W, H);
  }

  // Letter card
  const cardX = 90, cardY = 330, cardW = W - 180, cardH = 1060;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 48;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = theme.paper;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 28);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(cardX + 22, cardY + 22, cardW - 44, cardH - 44, 20);
  ctx.stroke();
  await drawStampAndPostmark(ctx, cardX + cardW - 205, cardY + 42, theme.accent);

  ctx.textAlign = "center";
  ctx.fillStyle = theme.accent;
  ctx.font = lang === "bn"
    ? "700 52px 'Noto Serif Bengali', 'Hind Siliguri', serif"
    : "700 52px 'Playfair Display', Georgia, serif";
  let y = cardY + 130;
  for (const line of wrapLines(ctx, title, cardW - 170).slice(0, 2)) {
    ctx.fillText(line, W / 2, y);
    y += 72;
  }
  ctx.fillStyle = theme.ink;
  ctx.font = lang === "bn"
    ? "56px 'Galada', 'Hind Siliguri', cursive"
    : "62px 'Caveat', cursive";
  y += 46;
  for (const line of wrapLines(ctx, truncateForCard(cardText, 420), cardW - 190).slice(0, 9)) {
    if (line) ctx.fillText(line, W / 2, y);
    y += 92;
    if (y > cardY + cardH - 70) break;
  }

  // Branding under the card (no sender identity, ever)
  ctx.fillStyle = "#fff8e9";
  ctx.font = "700 58px 'Playfair Display', Georgia, serif";
  ctx.fillText("Letter Share", W / 2, cardY + cardH + 130);
  ctx.font = "600 42px 'Hind Siliguri', Inter, sans-serif";
  ctx.fillText(lang === "bn" ? "\u09ac\u09c7\u09a8\u09be\u09ae\u09c0 \u099a\u09bf\u09a0\u09bf \u09aa\u09be\u09a8" : "get anonymous letters", W / 2, cardY + cardH + 205);
  ctx.font = "500 32px Inter, sans-serif";
  ctx.globalAlpha = 0.85;
  let urlY = cardY + cardH + 268;
  for (const line of wrapLines(ctx, url.replace(/^https?:\/\//, "").replace(/\//g, "/ "), W - 200).slice(0, 2)) {
    ctx.fillText(line.replace(/\s/g, ""), W / 2, urlY);
    urlY += 42;
  }
  ctx.globalAlpha = 1;

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not create image"))),
      "image/png",
    );
  });
}

/** Public helper for letter-page story actions ("On a photo" / "Share to story"). */
export async function createStoryCardBlob(options: {
  title: string;
  url: string;
  cardText: string;
  theme?: ThemeId | LetterTheme;
  lang: Lang;
  background: "dark" | HTMLImageElement;
  stampId?: string | null;
  /** Profile identity for mailbox shares only. Never set for private letters. */
  username?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  avatarId?: string | null;
}): Promise<Blob> {
  currentStampId = options.stampId ?? null;
  return drawStoryCardOnBackground({
    title: options.title,
    url: options.url,
    cardText: options.cardText,
    theme: resolveTheme(options.theme),
    lang: options.lang,
    background: options.background,
  });
}

export async function drawLinkCard(
  url: string,
  theme: LetterTheme,
  lang: Lang,
): Promise<Blob> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");

  try {
    await document.fonts.ready;
  } catch {
    // Fallback fonts still render.
  }

  ctx.fillStyle = theme.paper;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, W - 96, H - 96);
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(72, 72, W - 144, H - 144);
  drawAlpanaRow(ctx, 160, W, theme.accent);
  await drawStampAndPostmark(ctx, W - 250, 190, theme.accent);

  ctx.textAlign = "center";
  ctx.fillStyle = theme.accent;
  ctx.font = "700 64px 'Playfair Display', Georgia, serif";
  ctx.fillText("Letter Share", W / 2, 320);
  ctx.fillStyle = theme.ink;
  ctx.font =
    lang === "bn"
      ? "700 50px 'Noto Serif Bengali', serif"
      : "600 46px Inter, sans-serif";
  ctx.fillText(
    lang === "bn" ? "আমাকে একটি চিঠি লিখুন" : "Write me a letter",
    W / 2,
    420,
  );

  // Real scannable QR code, generated locally (no external service).
  const qrCanvas = document.createElement("canvas");
  await QRCode.toCanvas(qrCanvas, url, { width: 460, margin: 2, color: { dark: "#292421", light: "#FFFCF2" } });
  ctx.drawImage(qrCanvas, (W - 460) / 2, 500, 460, 460);
  // The link itself, written clearly so anyone can type it.
  ctx.fillStyle = theme.ink;
  ctx.font = "700 52px Inter, sans-serif";
  const display = url.replace(/^https?:\/\//, "");
  const chunks: string[] = [];
  let current = "";
  for (const ch of display) {
    if (ctx.measureText(current + ch).width > W - 280 && current) {
      chunks.push(current);
      current = ch;
    } else {
      current += ch;
    }
  }
  if (current) chunks.push(current);
  let y = 1040;
  for (const chunk of chunks.slice(0, 5)) {
    ctx.fillText(chunk, W / 2, y);
    y += 78;
  }

  drawAlpanaRow(ctx, H - 220, W, theme.accent);
  ctx.fillStyle = theme.accent;
  ctx.font =
    lang === "bn"
      ? "700 42px 'Noto Serif Bengali', serif"
      : "700 42px 'Playfair Display', Georgia, serif";
  ctx.fillText(
    lang === "bn" ? "কিছু কথা চিঠিতেই সুন্দর।" : "Some words deserve a letter.",
    W / 2,
    H - 130,
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not create image"))),
      "image/png",
    );
  });
}

/** Square 1080x1080 profile/post card with stamp and postmark. */
export async function drawSquareCard(title: string, url: string, cardText: string, theme: LetterTheme, lang: Lang, identity?: ShareIdentity): Promise<Blob> {
  const W = 1080, H = 1080;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  try { await document.fonts.ready; } catch { /* fallback */ }
  ctx.fillStyle = theme.paper; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = theme.border; ctx.lineWidth = 4; ctx.strokeRect(44, 44, W - 88, H - 88);
  ctx.strokeStyle = theme.accent; ctx.lineWidth = 2; ctx.strokeRect(66, 66, W - 132, H - 132);
  drawAlpanaRow(ctx, 140, W, theme.accent);
  await drawStampAndPostmark(ctx, W - 250, 180, theme.accent);
  ctx.textAlign = "center";
  ctx.fillStyle = theme.accent;
  ctx.font = lang === "bn" ? "700 58px 'Noto Serif Bengali', serif" : "700 58px 'Playfair Display', serif";
  const hasAvatar = await drawAvatarCircle(ctx, identity, W / 2, 300, 78);
  let y = hasAvatar ? 470 : 330;
  for (const line of wrapLines(ctx, title, W - 340).slice(0, 3)) { ctx.fillText(line, W / 2, y); y += 78; }
  if (identity?.username) { ctx.fillStyle = theme.ink; ctx.globalAlpha = 0.75; ctx.font = "600 38px Inter, sans-serif"; ctx.fillText(`@${identity.username}`, W / 2, y); ctx.globalAlpha = 1; y += 56; ctx.fillStyle = theme.accent; }
  ctx.fillStyle = theme.ink;
  ctx.font = lang === "bn" ? "54px 'Galada', cursive" : "60px 'Caveat', cursive";
  y += 40;
  for (const line of wrapLines(ctx, truncateForCard(identity?.bio?.trim() || cardText, 260), W - 300).slice(0, 5)) {
    if (line) ctx.fillText(line, W / 2, y);
    y += 88;
  }
  ctx.fillStyle = theme.accent;
  ctx.font = "700 46px 'Playfair Display', serif";
  ctx.fillText("Letter Share · হৃদয়ের ডাকঘর", W / 2, H - 170);
  ctx.fillStyle = theme.ink;
  ctx.font = "500 34px Inter, sans-serif";
  ctx.globalAlpha = 0.85;
  ctx.fillText(url.replace(/^https?:\/\//, ""), W / 2, H - 105);
  ctx.globalAlpha = 1;
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not create image"))), "image/png");
  });
}

export function downloadBlob(blob: Blob, filename: string) {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
}

/**
 * Direct sharing everywhere: native share sheet (with story-card image
 * file when the device supports it), WhatsApp / Facebook / X / Telegram /
 * Messenger / email links, copy link, story card and link card downloads.
 * Only `title`, `text` and `url` are shared; nothing else is added.
 */
export function ShareSheet({
  title,
  text,
  url,
  lang: langProp,
  cardText,
  theme: themeProp,
  stampId,
  actionsRef,
  username,
  bio,
  avatarUrl,
  avatarId,
  onShared,
}: ShareSheetProps) {
  const identity: ShareIdentity = { username, bio, avatarUrl, avatarId };
  const { lang: contextLang, t } = useLang();
  const lang = langProp ?? contextLang;
  const theme = resolveTheme(themeProp);
  currentStampId = stampId ? stampId.split(/[|,]/)[0] : null;
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const pendingRef = useRef(false);
  async function runPending(key: string, fn: () => Promise<void>) {
    if (pendingRef.current) return;
    pendingRef.current = true; setPending(key);
    try { await fn(); } finally { pendingRef.current = false; setPending(null); }
  }
  const [canNativeShare, setCanNativeShare] = useState(false);
  const [absoluteUrl, setAbsoluteUrl] = useState(url);
  const inputId = useId();

  useEffect(() => {
    setAbsoluteUrl(absoluteShareUrl(url, canonicalOrigin(window.location.origin)));
    setCanNativeShare(typeof navigator !== "undefined" && "share" in navigator);
  }, [url]);

  const urls = useMemo(
    () => shareUrls(title, text, absoluteUrl),
    [title, text, absoluteUrl],
  );

  async function nativeShare() {
    try {
      // Prefer sharing the story card image file when supported.
      const blob = await drawStoryCard({
        title,
        url: absoluteUrl,
        cardText: cardText ?? text,
        theme,
        lang,
        identity,
      });
      const file = new File([blob], storyCardFilename(), { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ text: singleLineShareText(text), url: absoluteUrl, files: [file] });
        onShared?.("native");
        return;
      }
      await navigator.share({ text: singleLineShareText(text), url: absoluteUrl });
      onShared?.("native");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      // Fall back to plain link share, then to copy.
      try {
        await navigator.share({ text: singleLineShareText(text), url: absoluteUrl });
        onShared?.("native");
      } catch {
        await copyLink();
      }
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(absoluteUrl);
      onShared?.("copy");
      setStatus(t("share.copied"));
    } catch {
      setStatus(t("share.copyFailed"));
    }
  }

  async function downloadStory() {
    try {
      const blob = await drawStoryCard({
        title,
        url: absoluteUrl,
        cardText: cardText ?? text,
        theme,
        lang,
        identity,
      });
      downloadBlob(blob, storyCardFilename());
      onShared?.("story-card");
      setStatus(t("share.storyCard"));
    } catch {
      setStatus(t("common.error"));
    }
  }

  useEffect(() => {
    if (actionsRef) actionsRef.current = { downloadLinkCard };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actionsRef, absoluteUrl, theme, lang]);

  async function downloadLinkCard() {
    try {
      const blob = await drawLinkCard(absoluteUrl, theme, lang);
      downloadBlob(blob, linkCardFilename());
      onShared?.("link-card");
      setStatus(t("share.linkCard"));
    } catch {
      setStatus(t("common.error"));
    }
  }

  const channels = [
    { key: "whatsapp", label: "WhatsApp", href: urls.whatsapp, Icon: WhatsAppIcon },
    { key: "facebook", label: "Facebook", href: urls.facebook, Icon: FacebookIcon },
  ];
  const channelsAfterInstagram = [
    { key: "x", label: "X", href: urls.x, Icon: XIcon },
    { key: "telegram", label: "Telegram", href: urls.telegram, Icon: TelegramIcon },
    { key: "messenger", label: "Messenger", href: urls.messenger, Icon: MessengerIcon },
    { key: "email", label: t("share.email"), href: urls.email, Icon: null },
  ];

  // Icon sheet first: every platform, native share only as More inside.
  return (
    <section className="share-sheet" aria-label={t("share.title")}>
      <h3 style={{ fontSize: 20 }}>{t("share.shareLetter")}</h3>


      <div className="share-card-preview share-card-preview--no-collide" aria-label={lang === "bn" ? "শেয়ার কার্ড প্রিভিউ" : "Share card preview"} style={{ minWidth: 0, boxSizing: "border-box" }}>
        <div className="share-card-preview-head" style={{ display: "flex", alignItems: "flex-start", gap: 10, minWidth: 0 }}>
          <div className="share-card-preview-identity" style={{ flex: "1 1 auto", minWidth: 0, textAlign: "left" }}>
            <p className="share-card-preview-brand" style={{ margin: "2px 0 4px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>হৃদয়ের ডাকঘর · Letter Share</p>
            <div className="share-card-preview-person">
              {(avatarUrl || avatarId) && (
                <span className="share-card-preview-avatar">
                  <AvatarDisplay avatarUrl={avatarUrl} avatarId={avatarId} name={title} size={54} />
                </span>
              )}
              <span className="share-card-preview-person-text">
                <p className="share-card-preview-title share-card-preview-name" title={title} style={{ margin: 0, maxWidth: "100%", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", overflowWrap: "normal" }}>{title}</p>
                {username && <p className="share-card-preview-text share-card-preview-username" title={`@${username}`} style={{ fontWeight: 700, margin: "2px 0 0", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>@{username}</p>}
              </span>
            </div>
          </div>
          <div className="share-card-preview-marks" aria-hidden="true" style={{ display: "flex", alignItems: "flex-start", gap: 6, flex: "none" }}>
            <span className="share-card-preview-stamp" style={{ position: "static", display: "block", width: 56, height: 56, flex: "none" }}><img src="/logo-header-128h.png" alt="" width={56} height={56} style={{ objectFit: "contain", display: "block", width: 56, height: 56 }} /></span>
          </div>
        </div>
        {bio?.trim() && <p className="share-card-preview-text" style={{ textAlign: "left", margin: "8px 0 0", minWidth: 0 }}>{bio.trim()}</p>}
        {singleLineShareText(cardText ?? text) !== singleLineShareText(title) && (
          <p className="share-card-preview-text" style={{ textAlign: "left", margin: "8px 0 0", minWidth: 0 }}>{cardText ?? text}</p>
        )}
        <p className="share-card-preview-url share-url-plain" title={absoluteUrl} style={{ color: "var(--ink)", textDecoration: "none", textAlign: "left", maxWidth: "100%", whiteSpace: "normal", overflowWrap: "anywhere", wordBreak: "break-word" }}>{absoluteUrl.replace(/^https?:\/\//, "")}</p>
      </div>

      <div className="share-link-row">
        <label className="visually-hidden" htmlFor={inputId}>{t("share.copyLink")}</label>
        <input id={inputId} className="input share-url-input share-url-plain" readOnly value={absoluteUrl} style={{ color: "var(--ink)", textDecoration: "none", minWidth: 0 }} />
      </div>

      <div className="share-icon-grid">
        {channels.map(({ key, label, href, Icon }) => (
          <a key={key} className="share-icon-option" href={href} aria-label={label} title={label} onClick={() => onShared?.(key)}
            target="_blank" rel="noopener noreferrer">
            <span className="share-icon-circle"><Icon size={26} /></span>
          </a>
        ))}
        <button type="button" className="share-icon-option" aria-label="Instagram" title="Instagram"
          disabled={!!pending} aria-busy={pending === "instagram"}
          onClick={() => runPending("instagram", downloadStory)}>
          <span className="share-icon-circle"><InstagramIcon size={26} /></span>
        </button>
        {channelsAfterInstagram.map(({ key, label, href, Icon }) => (
          <a key={key} className="share-icon-option" href={href} aria-label={label} title={label} onClick={() => onShared?.(key)}
            target={key === "email" || key === "messenger" ? undefined : "_blank"}
            rel="noopener noreferrer">
            <span className="share-icon-circle">{Icon ? <Icon size={26} /> : <PostBoxMenuIcon size={24} />}</span>
          </a>
        ))}
        <button type="button" className="share-icon-option" aria-label={t("share.copyLink")} title={t("share.copyLink")}
          disabled={!!pending} aria-busy={pending === "copy"}
          onClick={() => runPending("copy", copyLink)}>
          <span className="share-icon-circle">{status === t("share.copied") ? <Check size={24} aria-hidden="true" /> : <Copy size={24} aria-hidden="true" />}</span>
        </button>
        <button type="button" className="share-icon-option" aria-label={lang === "bn" ? "স্টোরি কার্ড" : "Story card"} title={lang === "bn" ? "স্টোরি কার্ড" : "Story card"}
          disabled={!!pending} aria-busy={pending === "story"}
          onClick={() => runPending("story", downloadStory)}>
          <span className="share-icon-circle"><RectangleVertical size={24} aria-hidden="true" /></span>
        </button>
        <button type="button" className="share-icon-option" aria-label={lang === "bn" ? "বর্গ কার্ড 1080" : "Square card 1080"} title={lang === "bn" ? "বর্গ কার্ড 1080" : "Square card 1080"}
          disabled={!!pending} aria-busy={pending === "square"}
          onClick={() => runPending("square", async () => {
            try {
              downloadBlob(await drawSquareCard(title, absoluteUrl, cardText ?? text, theme, lang, identity), "letter-share-square.png");
              onShared?.("square-card");
              setStatus(lang === "bn" ? "বর্গ কার্ড তৈরি।" : "Square card ready.");
            } catch { setStatus(t("common.error")); }
          })}>
          <span className="share-icon-circle"><ImageDown size={24} aria-hidden="true" /></span>
        </button>
        <button type="button" className="share-icon-option" aria-label={t("share.linkCard")} title={t("share.linkCard")}
          disabled={!!pending} aria-busy={pending === "link"}
          onClick={() => runPending("link", downloadLinkCard)}>
          <span className="share-icon-circle"><QrCode size={24} aria-hidden="true" /></span>
        </button>
        <button type="button" className="share-icon-option" aria-label={lang === "bn" ? "আরও, ডিভাইস শেয়ার" : "More, device share"} title={lang === "bn" ? "আরও, ডিভাইস শেয়ার" : "More, device share"}
          disabled={!!pending} aria-busy={pending === "more"}
          onClick={() => runPending("more", canNativeShare ? nativeShare : copyLink)}>
          <span className="share-icon-circle"><MoreHorizontal size={24} aria-hidden="true" /></span>
        </button>
      </div>

      <p className="share-status" role="status" aria-live="polite">{status}</p>
    </section>
  );
}

export default ShareSheet;
