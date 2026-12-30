// Generates Gmail-safe hosted PNG motifs for the auth letter emails.
// Gmail strips SVG, so every decorative motif ships as a PNG under
// public/email/ and is referenced by absolute URL from lib/auth-email.ts.
// Run: node scripts/generate-email-assets.mjs
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "public", "email");
await mkdir(outDir, { recursive: true });

const RED = "#A5232C";
const TERRA = "#B4552D";
const BROWN = "#6B3A24";
const GOLD = "#C79A3B";
const CREAM = "#FFF3D6";

const png = async (name, svg, width, height) => {
  await sharp(Buffer.from(svg)).resize(width, height).png().toFile(path.join(outDir, name));
  console.log("wrote", name);
};

// --- Alpana corner: rice-paste line work, kolka paisley + lotus centre,
// deep red / terracotta / gold on cream. No festive red-green pairing. ---
const petals = Array.from({ length: 9 }, (_, i) => {
  const a = (i / 8) * (Math.PI / 2);
  const x = 18 + Math.cos(a) * 118;
  const y = 18 + Math.sin(a) * 118;
  const deg = (a * 180) / Math.PI + 90;
  // Kolka: paisley teardrop with curled tip and inner seed dot.
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${deg.toFixed(1)})">
    <path d="M0 -27 C 13 -16, 14 4, 4 17 C -4 27, -16 22, -15 10 C -14 0, -5 -3, -1 3 C 2 8, -2 13, -6 11" fill="none" stroke="${i % 2 ? TERRA : RED}" stroke-width="3.6" stroke-linecap="round"/>
    <circle cx="1" cy="-8" r="3.6" fill="${GOLD}"/></g>`;
}).join("");
const dots = Array.from({ length: 13 }, (_, i) => {
  const a = (i / 12) * (Math.PI / 2);
  const x = 18 + Math.cos(a) * 168;
  const y = 18 + Math.sin(a) * 168;
  return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i % 2 ? 3.4 : 5}" fill="${i % 2 ? GOLD : RED}"/>`;
}).join("");
await png("alpana-corner.png", `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 240 240">
  <path d="M18 222 A204 204 0 0 1 222 18" fill="none" stroke="${RED}" stroke-width="3" stroke-dasharray="1 9" stroke-linecap="round"/>
  <path d="M18 196 A178 178 0 0 1 196 18" fill="none" stroke="${TERRA}" stroke-width="2.5"/>
  <path d="M18 150 A132 132 0 0 1 150 18" fill="none" stroke="${GOLD}" stroke-width="2"/>
  <path d="M18 92 A74 74 0 0 1 92 18" fill="none" stroke="${RED}" stroke-width="3"/>
  ${petals}${dots}
  <g transform="translate(30 30)"><circle r="21" fill="none" stroke="${RED}" stroke-width="3.4"/>
  <path d="M0 -14 C5 -6, 5 3, 0 9 C-5 3, -5 -6, 0 -14 Z" fill="none" stroke="${RED}" stroke-width="3"/>
  <path d="M-13 -5 C-6 -3, -2 2, 0 9 C-8 8, -13 3, -13 -5 Z" fill="none" stroke="${TERRA}" stroke-width="2.6"/>
  <path d="M13 -5 C6 -3, 2 2, 0 9 C8 8, 13 3, 13 -5 Z" fill="none" stroke="${TERRA}" stroke-width="2.6"/>
  <path d="M-13 12 C-5 16, 5 16, 13 12" fill="none" stroke="${GOLD}" stroke-width="2.6" stroke-linecap="round"/>
  <circle cy="2" r="2.8" fill="${GOLD}"/></g>
</svg>`, 480, 480);

// --- Alpana border strip -------------------------------------------------
const motif = (x) => `<g transform="translate(${x} 28)">
  <path d="M0 -17 L13 0 L0 17 L-13 0 Z" fill="none" stroke="${RED}" stroke-width="3.4"/>
  <path d="M0 -8 L6 0 L0 8 L-6 0 Z" fill="${RED}"/>
  <circle cx="30" cy="0" r="3.6" fill="${GOLD}"/>
  <path d="M48 -13 C 58 -4, 58 4, 48 13 C 38 4, 38 -4, 48 -13 Z" fill="none" stroke="${TERRA}" stroke-width="3"/>
  <circle cx="48" cy="0" r="3" fill="${TERRA}"/>
  <circle cx="66" cy="0" r="3.6" fill="${GOLD}"/></g>`;
await png("alpana-border.png", `<svg xmlns="http://www.w3.org/2000/svg" width="1240" height="56" viewBox="0 0 1240 56">
  <line x1="0" y1="5" x2="1240" y2="5" stroke="${GOLD}" stroke-width="2"/>
  <line x1="0" y1="51" x2="1240" y2="51" stroke="${GOLD}" stroke-width="2"/>
  ${Array.from({ length: 13 }, (_, i) => motif(28 + i * 96)).join("")}
</svg>`, 1240, 56);

// --- Nakshi running-stitch strip ----------------------------------------
const stitches = Array.from({ length: 40 }, (_, i) =>
  `<line x1="${12 + i * 31}" y1="18" x2="${30 + i * 31}" y2="18" stroke="${i % 2 ? TERRA : RED}" stroke-width="4.5" stroke-linecap="round"/>`).join("");
await png("nakshi-stitch.png", `<svg xmlns="http://www.w3.org/2000/svg" width="1240" height="36" viewBox="0 0 1240 36">${stitches}</svg>`, 1240, 36);

// --- Jamdani footer weave ------------------------------------------------
const weave = Array.from({ length: 16 }, (_, i) => {
  const x = 40 + i * 78;
  return `<g transform="translate(${x} 36)">
    <path d="M0 -24 L20 0 L0 24 L-20 0 Z" fill="none" stroke="${CREAM}" stroke-width="2.6"/>
    <path d="M0 -13 L11 0 L0 13 L-11 0 Z" fill="none" stroke="${GOLD}" stroke-width="2.2"/>
    <circle r="3.4" fill="${GOLD}"/>
    <circle cx="39" cy="0" r="2.6" fill="${CREAM}"/></g>`;
}).join("");
await png("jamdani-footer.png", `<svg xmlns="http://www.w3.org/2000/svg" width="1240" height="72" viewBox="0 0 1240 72">
  <rect width="1240" height="72" fill="${TERRA}"/>${weave}</svg>`, 1240, 72);

// --- Wax seal ------------------------------------------------------------
const blob = Array.from({ length: 96 }, (_, i) => {
  const a = (i / 96) * Math.PI * 2;
  const r = 99 + Math.sin(a * 5) * 5 + Math.cos(a * 3) * 4;
  return `${i ? "L" : "M"}${(120 + Math.cos(a) * r).toFixed(1)} ${(120 + Math.sin(a) * r).toFixed(1)}`;
}).join(" ") + " Z";
// Cream lotus line work pressed into the wax, Alpana style.
const sealPetals = `
  <g fill="none" stroke="${CREAM}" stroke-width="5" stroke-linejoin="round">
    <path d="M120 62 C136 88, 136 116, 120 138 C104 116, 104 88, 120 62 Z"/>
    <path d="M72 88 C98 96, 114 114, 120 138 C94 136, 76 118, 72 88 Z"/>
    <path d="M168 88 C142 96, 126 114, 120 138 C146 136, 164 118, 168 88 Z"/>
    <path d="M66 150 C92 168, 148 168, 174 150" stroke="${GOLD}" stroke-linecap="round"/>
  </g>`;
await png("wax-seal.png", `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 240 240">
  <path d="${blob}" fill="#8F1B24"/>
  <circle cx="120" cy="120" r="82" fill="none" stroke="#C04A52" stroke-width="4"/>
  <circle cx="120" cy="120" r="70" fill="none" stroke="${CREAM}" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round"/>
  ${sealPetals}<circle cx="120" cy="120" r="13" fill="${GOLD}"/>
  <ellipse cx="88" cy="70" rx="42" ry="16" fill="#FFFFFF" opacity="0.14" transform="rotate(-28 88 70)"/>
</svg>`, 480, 480);

// --- Paper texture tile ---------------------------------------------------
let seed = 42;
const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const fibres = Array.from({ length: 130 }, () => {
  const x = rand() * 480, y = rand() * 480, l = 4 + rand() * 13, a = rand() * Math.PI;
  return `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x + Math.cos(a) * l).toFixed(1)}" y2="${(y + Math.sin(a) * l).toFixed(1)}" stroke="${rand() > 0.5 ? "#E8D7B9" : "#F3E7CB"}" stroke-width="1.1" opacity="0.32"/>`;
}).join("");
const speckles = Array.from({ length: 70 }, () =>
  `<circle cx="${(rand() * 480).toFixed(1)}" cy="${(rand() * 480).toFixed(1)}" r="${(0.7 + rand() * 1.4).toFixed(1)}" fill="#DFCFB3" opacity="0.5"/>`).join("");
await png("paper-texture.png", `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 480 480">
  <rect width="480" height="480" fill="#FFFCF2"/>${fibres}${speckles}</svg>`, 480, 480);

// --- Supplied stamp logo + postmark overlapping its corner only ---------
const logo = await sharp(path.join(root, "public", "logo-primary-transparent.png"))
  .resize(380, 318, { fit: "contain" }).png().toBuffer();
const postmark = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300">
  <g transform="rotate(-11 150 150)" fill="none" stroke="${BROWN}" opacity="0.82">
    <circle cx="150" cy="150" r="132" stroke-width="5"/>
    <circle cx="150" cy="150" r="104" stroke-width="3"/>
    <path d="M52 118 Q 96 100 150 118 T 248 118" stroke-width="3.4"/>
    <path d="M52 184 Q 96 166 150 184 T 248 184" stroke-width="3.4"/>
  </g>
  <g transform="rotate(-11 150 150)" text-anchor="middle" fill="${BROWN}" opacity="0.9"
     font-family="Hind Siliguri, Noto Sans Bengali, sans-serif">
    <text x="150" y="104" font-size="27" font-weight="700" letter-spacing="3">DHAKA</text>
    <text x="150" y="150" font-size="30" font-weight="700">হৃদয়ের ডাকঘর</text>
    <text x="150" y="196" font-size="21" letter-spacing="4">LETTER SHARE</text>
  </g>
</svg>`);
await sharp({ create: { width: 560, height: 380, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([
    { input: logo, left: 168, top: 34 },
    { input: await sharp(postmark).png().toBuffer(), left: 8, top: 42 },
  ])
  .png().toFile(path.join(outDir, "stamp-postmark.png"));
console.log("wrote stamp-postmark.png");

// Flipped Alpana corners (Gmail ignores CSS transforms, ship each corner).
const corner = path.join(outDir, "alpana-corner.png");
await sharp(corner).flop().png().toFile(path.join(outDir, "alpana-corner-tr.png"));
await sharp(corner).flip().png().toFile(path.join(outDir, "alpana-corner-bl.png"));
await sharp(corner).flip().flop().png().toFile(path.join(outDir, "alpana-corner-br.png"));
console.log("wrote alpana corner variants");
