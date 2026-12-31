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
/** Word wrap by estimated advance; shaping itself is done by librsvg/Pango. */
function wrap(text: string, fontSize: number, maxWidth: number, maxLines: number): string[] {
  const per = fontSize * 0.60;
  const maxChars = Math.max(6, Math.floor(maxWidth / per));
  const words = text.split(" ").filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (graphemes(next).length <= maxChars || !cur) cur = next;
    else { lines.push(cur); cur = w; }
    if (lines.length === maxLines) break;
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length === maxLines && graphemes(words.join(" ")).length > graphemes(lines.join(" ")).length) {
    lines[maxLines - 1] = truncateOgText(lines[maxLines - 1], maxChars);
  }
  return lines.length ? lines : [""];
}
function textBlock(lines: string[], x: number, y: number, size: number, color: string, lh = 1.3, family = "Noto Serif Bengali", weight = 700, spacing = 0) {
  return lines.map((l, i) =>
    `<text x="${x}" y="${y + i * size * lh}" font-family="${family}" font-weight="${weight}" font-size="${size}" letter-spacing="${spacing}" fill="${color}">${esc(l)}</text>`
  ).join("");
}

/**
 * Bengali old postcard share card, 1200x630. Public data only.
 * Rendered with sharp/librsvg (Pango + HarfBuzz) because satori does not
 * shape Bengali conjuncts and vowel signs correctly.
 */
export async function postcardOg(opts: {
  title: string;
  subtitle: string;
  line: string;
  initial: string;
  /** Profile avatar: public path (/avatars/..svg) or uploaded data URL. */
  avatarSrc?: string | null;
  /** Profile bio, drawn under the username. Empty stays clean. */
  bio?: string | null;
}) {
  const title = truncateOgText(opts.title, 42);
  const subtitle = truncateOgText(opts.subtitle, 48);
  const line = truncateOgText(opts.line, 64);
  const n = graphemes(title).length;
  const titleSize = n > 30 ? 46 : n > 20 ? 56 : n > 14 ? 66 : 78;
  const titleLines = wrap(title, titleSize, 610, 3);
  const subLines = wrap(subtitle, 40, 610, 2);
  const lineLines = wrap(line, 38, 610, 2);

  const [sharp, logoData] = await Promise.all([
    loadSharp(),
    readFile(join(process.cwd(), "public", "logo-primary-transparent.png")),
  ]);
  // Avatar as an embedded raster: preset SVG and uploaded data URLs both
  // become a small PNG so librsvg never has to fetch or guess a format.
  let avatarData: string | null = null;
  if (opts.avatarSrc) {
    try {
      const raw = opts.avatarSrc.startsWith("data:")
        ? Buffer.from(opts.avatarSrc.split(",")[1] || "", "base64")
        : await readFile(join(process.cwd(), "public", opts.avatarSrc.replace(/^\//, "")));
      const png = await sharp(raw).resize(240, 240, { fit: "cover" }).png().toBuffer();
      avatarData = png.toString("base64");
    } catch { avatarData = null; }
  }
  const bio = truncateOgText(opts.bio || "", 90);
  const stripes = Array.from({ length: 24 }).map((_, i) => {
    const x = 70 + i * 46;
    return `<polygon points="${x},52 ${x + 11},64 ${x},76 ${x - 11},64" fill="none" stroke="#A5232C" stroke-width="2.4"/><circle cx="${x}" cy="64" r="2.6" fill="#A5232C"/><circle cx="${x + 23}" cy="64" r="2.4" fill="#B4552D"/>`;
  }).join("");

  const lineIsBn = /[\u0980-\u09FF]/.test(line);
  let y = 178;
  const eyebrow = textBlock(["হৃদয়ের ডাকঘর"], 100, y, 48, "#A5232C", 1.3, "Galada", 400)
    + textBlock(["LETTER SHARE"], 442, y - 10, 27, "#75604D", 1.3, "Noto Serif Bengali", 700, 7);
  y += 44 + titleSize * 1.12;
  const titleSvg = textBlock(titleLines, 100, y, titleSize, "#292421", 1.38);
  y += titleLines.length * titleSize * 1.38 - titleSize * 0.55;
  const rule = `<line x1="102" y1="${y}" x2="240" y2="${y}" stroke="#A5232C" stroke-width="3"/><polygon points="258,${y - 8} 268,${y} 258,${y + 8} 248,${y}" fill="#A5232C"/><line x1="278" y1="${y}" x2="416" y2="${y}" stroke="#A5232C" stroke-width="3"/>`;
  y += 58;
  const subSvg = textBlock(subLines, 100, y, 40, "#75604D", 1.35, "Noto Serif Bengali", 600);
  y += subLines.length * 54 + 14;
  const lineSvg = textBlock(lineLines, 100, y, lineIsBn ? 46 : 38, "#7A3B22", 1.4, lineIsBn ? "Galada" : "Noto Serif Bengali", lineIsBn ? 400 : 600);
  const bioLines = bio ? wrap(bio, 34, 610, 2) : [];
  const bioSvg = bio ? textBlock(bioLines, 100, y + lineLines.length * 54 + 18, 34, "#75604D", 1.4, "Noto Serif Bengali", 500) : "";
  const avatarSvg = avatarData
    ? `<defs><clipPath id="avatarClip"><circle cx="950" cy="478" r="54"/></clipPath></defs>` +
      `<image href="data:image/png;base64,${avatarData}" x="896" y="424" width="108" height="108" preserveAspectRatio="xMidYMid slice" clip-path="url(#avatarClip)"/>` +
      `<circle cx="950" cy="478" r="54" fill="none" stroke="#A5232C" stroke-width="5"/>`
    : "";

  const svg = `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
<rect width="1200" height="630" fill="#FFF8E9"/>
${stripes}
<rect x="48" y="90" width="1104" height="492" rx="24" fill="#FFFCF2" stroke="#DFCFB3" stroke-width="3"/>
${eyebrow}${titleSvg}${rule}${subSvg}${lineSvg}${bioSvg}${avatarSvg}
<image href="data:image/png;base64,${logoData.toString("base64")}" x="820" y="140" width="260" height="220" preserveAspectRatio="xMidYMid meet"/>
</svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "no-store" },
  });
}
