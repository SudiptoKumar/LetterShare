/**
 * Letter paper themes. Every theme is a real-letter surface: flat paper
 * colour, ink, one accent, a border tone and a handwriting class.
 * No gradients, glass or neon anywhere in this list.
 */
export type ThemeId =
  | "classic"
  | "alpana"
  | "shapla"
  | "monsoon"
  | "midnight"
  | "love"
  | "ruled"
  | "torn"
  | "airmail"
  | "cream"
  | "yellow"
  | "eid"
  | "birthday"
  | "thanks"
  | "sorry"
  | "congrats"
  | "inland";

export type LetterTheme = {
  id: ThemeId;
  nameBn: string;
  nameEn: string;
  /** Paper surface colour. */
  paper: string;
  /** Handwriting ink colour. */
  ink: string;
  /** Motif / seal / heading accent. */
  accent: string;
  /** Paper edge and divider tone. */
  border: string;
  /** Handwriting class from globals.css (Bangla face; LetterPaper swaps for English). */
  fontClass: string;
  /** Occasion grouping, when the paper is made for one. */
  occasion?: "eid" | "birthday" | "thanks" | "sorry" | "congrats" | "love";
};

export const THEMES: LetterTheme[] = [
  {
    id: "classic",
    nameBn: "ক্লাসিক চিঠি",
    nameEn: "Classic Chithi",
    paper: "#FFFCF2",
    ink: "#292421",
    accent: "#A5232C",
    border: "#DFCFB3",
    fontClass: "font-hand-bn",
  },
  {
    id: "alpana",
    nameBn: "আলপনা",
    nameEn: "Alpana",
    paper: "#FFF8E9",
    ink: "#3A2620",
    accent: "#A5232C",
    border: "#D9A05B",
    fontClass: "font-hand-bn",
  },
  {
    id: "shapla",
    nameBn: "শাপলা",
    nameEn: "Shapla",
    paper: "#FFF8E9",
    ink: "#3A2620",
    accent: "#A5232C",
    border: "#D9A05B",
    fontClass: "font-hand-bn",
  },
  {
    id: "monsoon",
    nameBn: "বর্ষা",
    nameEn: "Monsoon",
    paper: "#F2F5F1",
    ink: "#26333A",
    accent: "#3E6259",
    border: "#B7C8BE",
    fontClass: "font-hand-bn",
  },
  {
    id: "midnight",
    nameBn: "মধ্যরাত",
    nameEn: "Midnight",
    paper: "#23201D",
    ink: "#F5E9D4",
    accent: "#E88B8E",
    border: "#4A4238",
    fontClass: "font-hand-bn",
  },
  {
    id: "love",
    nameBn: "ভালোবাসার চিঠি",
    nameEn: "Love Letter",
    paper: "#FFF6F0",
    ink: "#4A2430",
    accent: "#B03050",
    border: "#EFC3C0",
    fontClass: "font-hand-bn",
    occasion: "love",
  },
  {
    id: "ruled",
    nameBn: "খাতার পাতা",
    nameEn: "Ruled Notebook",
    paper: "#FDFDF8",
    ink: "#2B2F4A",
    accent: "#A5232C",
    border: "#C9D2E0",
    fontClass: "font-hand-kalam",
  },
  {
    id: "torn",
    nameBn: "পুরনো ছেঁড়া কাগজ",
    nameEn: "Torn Vintage",
    paper: "#F3E6C8",
    ink: "#43331F",
    accent: "#8A5A2B",
    border: "#D8BE8E",
    fontClass: "font-hand-bn",
  },
  {
    id: "airmail",
    nameBn: "নকশি কাঁথা",
    nameEn: "Nakshi Kantha",
    paper: "#FFFEF9",
    ink: "#292421",
    accent: "#A5232C",
    border: "#B4552D",
    fontClass: "font-hand-kalam",
  },
  {
    id: "cream",
    nameBn: "নরম ক্রিম",
    nameEn: "Soft Cream",
    paper: "#FBF3DF",
    ink: "#3D3226",
    accent: "#7A3B22",
    border: "#E4D3AC",
    fontClass: "font-hand-bn",
  },
  {
    id: "yellow",
    nameBn: "হলুদ চিরকুট",
    nameEn: "Yellow Note",
    paper: "#FFF3B0",
    ink: "#4A3B12",
    accent: "#A5232C",
    border: "#EAD27A",
    fontClass: "font-hand-kalam",
  },
  {
    id: "eid",
    nameBn: "ঈদ মোবারক",
    nameEn: "Eid Mubarak",
    paper: "#F4F8EE",
    ink: "#22392B",
    accent: "#2E5E43",
    border: "#C4D8B8",
    fontClass: "font-hand-bn",
    occasion: "eid",
  },
  {
    id: "birthday",
    nameBn: "জন্মদিন",
    nameEn: "Birthday",
    paper: "#FFF9EC",
    ink: "#402E2A",
    accent: "#C0562F",
    border: "#F0D3A8",
    fontClass: "font-hand-bn",
    occasion: "birthday",
  },
  {
    id: "thanks",
    nameBn: "ধন্যবাদ",
    nameEn: "Thank You",
    paper: "#FCF7EA",
    ink: "#33302A",
    accent: "#7A3B22",
    border: "#DCC9A3",
    fontClass: "font-hand-bn",
    occasion: "thanks",
  },
  {
    id: "sorry",
    nameBn: "দুঃখিত",
    nameEn: "Sorry",
    paper: "#F6F3EE",
    ink: "#33363B",
    accent: "#5B6B7A",
    border: "#D5D9DC",
    fontClass: "font-hand-bn",
    occasion: "sorry",
  },
  {
    // পুরোনো ডাকঘর: the pale-blue inland letter sheet, folded and posted
    // without an envelope. Registered label + rubber date stamp render
    // on this paper only (LetterPaper), one motif section, no clutter.
    id: "inland",
    nameBn: "অন্তর্দেশীয় চিঠি",
    nameEn: "Inland Letter",
    paper: "#EDF4FA",
    ink: "#1F2A44",
    accent: "#A5232C",
    border: "#9DB8CC",
    fontClass: "font-hand-bn",
  },
  {
    id: "congrats",
    nameBn: "অভিনন্দন",
    nameEn: "Congratulations",
    paper: "#FFFBEF",
    ink: "#33291A",
    accent: "#9A6B1F",
    border: "#E8D29A",
    fontClass: "font-hand-bn",
    occasion: "congrats",
  },
];

export const DEFAULT_THEME_ID: ThemeId = "classic";

export function getTheme(id: ThemeId | string | null | undefined): LetterTheme {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0];
}

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return THEMES.some((theme) => theme.id === value);
}

/** Accept either a theme id or a theme object (component props allow both). */
export function resolveTheme(theme: ThemeId | LetterTheme | null | undefined): LetterTheme {
  if (!theme) return THEMES[0];
  return typeof theme === "string" ? getTheme(theme) : theme;
}

/**
 * Future paper ideas, recorded in BUILD-NOTES.md, not built yet:
 * Nakshi Kantha, Jamdani, Rickshaw Art, Pohela Boishakh, Boi Mela,
 * River Boat, Tea Stall, Winter Morning, Village Home, Exam Paper.
 */
