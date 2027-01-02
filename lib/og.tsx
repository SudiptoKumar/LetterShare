import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * Vercel functions ship no Bengali fonts and librsvg ignores @font-face
 * data URIs, so Bangla rendered as tofu boxes live while local system
 * fonts masked it. Fix: point fontconfig at the bundled assets/ fonts
 * BEFORE sharp/librsvg is first loaded, so Pango shapes Bengali from
 * our own font files on any host. Verified with an empty fontconfig.
 */
let sharpPromise: Promise<typeof import("sharp").default> | null = null;
function loadSharp() {
  if (!sharpPromise) {
    sharpPromise = (async () => {
      const assetsDir = join(process.cwd(), "assets");
      const confDir = join(tmpdir(), "lettershare-fontconfig");
      await mkdir(join(confDir, "cache"), { recursive: true });
      const confPath = join(confDir, "fonts.conf");
      await writeFile(confPath,
        `<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd">` +
        `<fontconfig><dir>${assetsDir}</dir>` +
        `<cachedir>${join(confDir, "cache")}</cachedir></fontconfig>`);
      process.env.FONTCONFIG_FILE = confPath;
      process.env.FONTCONFIG_PATH = confDir;
      return (await import("sharp")).default;
    })();
  }
  return sharpPromise;
}

export const OG_SIZE = { width: 1200, height: 630 };

export function truncateOgText(value: string, max: number): string {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  let parts: string[];
  try {
    parts = Array.from(new Intl.Segmenter("bn", { granularity: "grapheme" }).segment(text), (x) => x.segment);
  } catch { parts = Array.from(text); }
  return parts.length <= max ? text : `${parts.slice(0, Math.max(1, max - 1)).join("").trimEnd()}…`;
}

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function graphemes(s: string): string[] {
  try { return Array.from(new Intl.Segmenter("bn", { granularity: "grapheme" }).segment(s), (x) => x.segment); }
  catch { return Array.from(s); }
}
function textBlock(lines: string[], x: number, y: number, size: number, color: string, lh = 1.3, family = "Noto Serif Bengali", weight = 700, spacing = 0) {
  return lines.map((l, i) =>
    `<text x="${x}" y="${y + i * size * lh}" font-family="${family}" font-weight="${weight}" font-size="${size}" letter-spacing="${spacing}" fill="${color}">${esc(l)}</text>`
  ).join("");
}

/** Estimated advance in ems, conservative enough for the bundled fonts. */
function estimatedWidth(text: string, fontSize: number): number {
  let ems = 0;
  for (const part of graphemes(text)) {
    const ch = part[0] || "";
    if (ch === " ") ems += 0.32;
    else if ("iljtfI.,'’|".includes(ch)) ems += 0.34;
    else if ("MW@".includes(ch)) ems += 0.94;
    else if (ch >= "A" && ch <= "Z") ems += 0.68;
    else if (ch >= "0" && ch <= "9") ems += 0.58;
    else if (ch >= "a" && ch <= "z") ems += 0.56;
    else ems += 0.78;
  }
  return ems * fontSize;
}

function wrapTitle(text: string, fontSize: number, maxWidth: number): string[] {
  const lines: string[] = [];
  let current = "";
  const pushCurrent = () => {
    if (current) lines.push(current);
    current = "";
  };
  for (const word of text.split(" ").filter(Boolean)) {
    const pieces: string[] = [];
    let piece = "";
    for (const part of graphemes(word)) {
      if (piece && estimatedWidth(piece + part, fontSize) > maxWidth) {
        pieces.push(piece);
        piece = part;
      } else piece += part;
    }
    if (piece) pieces.push(piece);
    for (const part of pieces) {
      const next = current ? `${current} ${part}` : part;
      if (estimatedWidth(next, fontSize) <= maxWidth) current = next;
      else {
        pushCurrent();
        current = part;
      }
    }
  }
  pushCurrent();
  return lines.length ? lines : [""];
}

/**
 * Keep the title clear of the Shapla divider. A normal one-line name sits
 * at y=252, 20px above its old position. Long names shrink and wrap to two
 * lines ending at y=256, so descenders never touch the flower at y=271.
 * Example: "Mohammed Rafirur Rahaman Ajad" renders at 50px on two lines.
 */
function fitTitle(title: string) {
  for (const size of [86, 80, 74, 68, 62, 58, 54, 50, 46, 42, 38]) {
    const lines = wrapTitle(title, size, 640);
    if (lines.length === 1) return { lines, size, y: 252, lineHeight: 1.16 };
    if (lines.length === 2 && size <= 50) return { lines, size, y: 198, lineHeight: 1.16 };
  }
  const lines = wrapTitle(title, 38, 640).slice(0, 2);
  lines[1] = truncateOgText(lines[1] || "", 24);
  return { lines, size: 38, y: 198, lineHeight: 1.16 };
}

const OG_RED = "#A5232C";
const OG_GREEN = "#2F6B4F";
const OG_PINK = "#E98AB4";
const OG_PINK_DARK = "#C94F83";

function borderRow(y: number, flip: boolean) {
  let s = "";
  for (let x = 0; x < 1200; x += 60) {
    s += `<g transform="translate(${x} ${y}) ${flip ? "scale(1 -1) translate(0 -56)" : ""}" fill="none" stroke="${OG_RED}" stroke-linecap="round"><line x1="0" y1="6" x2="60" y2="6" stroke-width="1.8"/><line x1="0" y1="12" x2="60" y2="12" stroke-width="1.5" stroke-dasharray="2.5 3.5"/><line x1="0" y1="16" x2="60" y2="16" stroke-width="1.6"/><path d="M0 16 A15 15 0 0 0 30 16 A15 15 0 0 0 60 16" stroke-width="2"/><path d="M4 16 A11 11 0 0 0 26 16 M34 16 A11 11 0 0 0 56 16" stroke-width="1.3"/><line x1="15" y1="31" x2="15" y2="41" stroke-width="1.4"/><line x1="45" y1="31" x2="45" y2="41" stroke-width="1.4"/><circle cx="15" cy="45" r="3" fill="${OG_RED}" stroke="none"/><circle cx="45" cy="45" r="3" fill="${OG_RED}" stroke="none"/><circle cx="30" cy="22" r="2" fill="${OG_RED}" stroke="none"/></g>`;
  }
  return s;
}

function ogLeaf(cx: number, cy: number, s: number, rot: number, flip = 1) {
  return `<path d="M0 0 Q26 -20 50 0 Q26 16 0 0Z M4 0 Q26 -3 46 0" transform="translate(${cx} ${cy}) rotate(${rot}) scale(${s * flip} ${s})" fill="#DCE8D2" stroke="${OG_GREEN}" stroke-width="2"/>`;
}

function shaplaBud(cx: number, cy: number, s = 1) {
  return `<g transform="translate(${cx} ${cy}) scale(${s})"><path d="M0 18 C-3 8 -3 -22 0 -38 C3 -22 3 8 0 18Z" fill="${OG_PINK}" stroke="${OG_PINK_DARK}" stroke-width="1.6"/><path d="M0 -38 C-12 -24 -15 -2 -8 16 C-3 20 3 20 8 16 C15 -2 12 -24 0 -38Z" fill="#F3B7CF" opacity=".72"/><path d="M-2 20 C-20 12 -24 -8 -18 -24 C-8 -12 -3 2 -2 20Z M2 20 C20 12 24 -8 18 -24 C8 -12 3 2 2 20Z" fill="#7FA653" stroke="${OG_GREEN}" stroke-width="1.6"/><path d="M0 20 L0 34" stroke="${OG_GREEN}" stroke-width="3" stroke-linecap="round"/><circle cx="-7" cy="-12" r="2.2" fill="#fff" opacity=".9"/><circle cx="8" cy="2" r="1.8" fill="#fff" opacity=".85"/></g>`;
}

function shaplaFlower(cx: number, cy: number, s = 1) {
  return `<g transform="translate(${cx} ${cy}) scale(${s})"><path d="M0 14 C-20 -8 -17 -38 0 -52 C17 -38 20 -8 0 14Z" fill="#FFF" stroke="#D9A7B8" stroke-width="2"/><path d="M0 -52 C-8 -34 -8 -8 0 14 C8 -8 8 -34 0 -52Z" fill="#F6C6DA" opacity=".8"/><path d="M-7 14 C-46 0 -64 -24 -58 -46 C-31 -35 -12 -10 -7 14Z M7 14 C46 0 64 -24 58 -46 C31 -35 12 -10 7 14Z" fill="#F6D7E2" stroke="#D9A7B8" stroke-width="2"/><path d="M-14 16 C-42 12 -58 2 -64 -10 C-42 -8 -24 2 -14 16Z M14 16 C42 12 58 2 64 -10 C42 -8 24 2 14 16Z" fill="#FBEAF1" stroke="#D9A7B8" stroke-width="1.7"/><circle cy="-7" r="6.5" fill="#F4B942"/><path d="M0 16 L0 30" stroke="${OG_GREEN}" stroke-width="3" stroke-linecap="round"/></g>`;
}

/** Divider 3, Shapla Pond with small buds, exactly as Karn selected. */
function shaplaPondDivider() {
  return `<path d="M94 326 q37 -16 74 0 t74 0 t74 0 t74 0 t74 0 t74 0 t74 0 t78 0" fill="none" stroke="#4E8A9A" stroke-width="3"/><path d="M120 339 q34 -12 68 0 t68 0 t68 0 t68 0" fill="none" stroke="#9CC5C9" stroke-width="2"/>${shaplaFlower(392, 314, .82)}${shaplaBud(238, 316, .62)}${shaplaBud(546, 316, .62)}${ogLeaf(150, 324, .58, -8)}${ogLeaf(634, 324, .58, 8, -1)}<ellipse cx="392" cy="344" rx="72" ry="7" fill="none" stroke="#9CC5C9" stroke-width="1.6" opacity=".7"/>`;
}

/**
 * Bengali old postcard share card, 1200x630. Public data only.
 * No avatar and no invitation line inside the card: the invitation stays
 * in the share text and metadata description outside the image.
 * Rendered with sharp/librsvg (Pango + HarfBuzz) because satori does not
 * shape Bengali conjuncts and vowel signs correctly.
 */
export async function postcardOg(opts: {
  title: string;
  subtitle: string;
  line: string;
  /** Public path shown under the feeling line, without the scheme. */
  path?: string;
}) {
  const title = truncateOgText(opts.title, 42);
  const subtitle = truncateOgText(opts.subtitle, 48);
  const line = truncateOgText(opts.line, 64);
  const path = truncateOgText(opts.path || "lettershare.vercel.app", 52);
  const fittedTitle = fitTitle(title);
  const titleSize = fittedTitle.size;
  const titleLines = fittedTitle.lines;
  const titleY = fittedTitle.y;
  const subtitleSize = graphemes(subtitle).length > 28 ? 34 : graphemes(subtitle).length > 18 ? 40 : 48;

  const [sharp, logoData, alponaRaw] = await Promise.all([
    loadSharp(),
    readFile(join(process.cwd(), "public", "logo-primary-transparent.png")),
    readFile(join(process.cwd(), "public", "alpona-1.svg"), "utf8").catch(() => ""),
  ]);
  const alponaInner = alponaRaw.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");

  const svg = `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
<rect width="1200" height="630" fill="#FFF6E3"/>
<rect x="26" y="26" width="1148" height="578" rx="28" fill="#FFFCF2" stroke="#E3D2B4" stroke-width="3"/>
<g opacity="0.08" fill="none" stroke="${OG_RED}" stroke-linecap="round" transform="translate(745 80) scale(1.55)">${alponaInner}</g>
<defs><clipPath id="cardClip"><rect x="26" y="26" width="1148" height="578" rx="28"/></clipPath></defs><g clip-path="url(#cardClip)">${borderRow(34, false)}${borderRow(540, true)}</g>
<text x="92" y="150" font-family="Galada" font-size="52" fill="${OG_RED}">হৃদয়ের ডাকঘর</text>
<text x="428" y="140" font-family="Noto Serif Bengali" font-weight="700" font-size="27" letter-spacing="8" fill="#75604D">LETTER SHARE</text>
${textBlock(titleLines, 90, titleY, titleSize, "#292421", fittedTitle.lineHeight)}
${shaplaPondDivider()}
<text x="92" y="386" font-family="Hind Siliguri" font-weight="700" font-size="${subtitleSize}" fill="#7A3B22">${esc(subtitle)}</text>
<text x="92" y="470" font-family="Hind Siliguri" font-weight="700" font-size="40" fill="${OG_RED}">${esc(line)}</text>
<text x="94" y="518" font-family="Hind Siliguri" font-weight="700" font-size="25" letter-spacing="2" fill="#75604D">${esc(path)}</text>
<g transform="rotate(-3 965 300)"><image href="data:image/png;base64,${logoData.toString("base64")}" x="790" y="150" width="350" height="292" preserveAspectRatio="xMidYMid meet"/></g>
<g opacity="0.55" transform="rotate(-12 1042 192)"><circle cx="1042" cy="192" r="54" fill="none" stroke="#75604D" stroke-width="3"/><circle cx="1042" cy="192" r="41" fill="none" stroke="#75604D" stroke-width="2"/><text x="1042" y="186" text-anchor="middle" font-family="Hind Siliguri" font-weight="700" font-size="19" fill="#75604D">2024</text><text x="1042" y="211" text-anchor="middle" font-family="Hind Siliguri" font-weight="700" font-size="19" fill="#75604D">2027</text></g>
</svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "no-store" },
  });
}
