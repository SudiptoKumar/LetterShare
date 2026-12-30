// Preset avatars: Karn supplied set (40 SVG, ids 41-80), served exact from
// public/avatars with no redraw or recolor. Ids are stable strings stored
// on the profile. The first motif set (lotus, shapla, ...) maps forward
// below so every previously saved avatarId keeps showing an avatar.
export const PRESET_AVATARS = [
  { id: "41-zayan", name: "Zayan", src: "/avatars/41-zayan.svg" },
  { id: "42-tisha", name: "Tisha", src: "/avatars/42-tisha.svg" },
  { id: "43-rehan", name: "Rehan", src: "/avatars/43-rehan.svg" },
  { id: "44-anika", name: "Anika", src: "/avatars/44-anika.svg" },
  { id: "45-kunal", name: "Kunal", src: "/avatars/45-kunal.svg" },
  { id: "46-shreya", name: "Shreya", src: "/avatars/46-shreya.svg" },
  { id: "47-nafiz", name: "Nafiz", src: "/avatars/47-nafiz.svg" },
  { id: "48-nisha", name: "Nisha", src: "/avatars/48-nisha.svg" },
  { id: "49-farhan", name: "Farhan", src: "/avatars/49-farhan.svg" },
  { id: "50-aisha", name: "Aisha", src: "/avatars/50-aisha.svg" },
  { id: "51-aryan", name: "Aryan", src: "/avatars/51-aryan.svg" },
  { id: "52-lamia", name: "Lamia", src: "/avatars/52-lamia.svg" },
  { id: "53-rohit", name: "Rohit", src: "/avatars/53-rohit.svg" },
  { id: "54-sana", name: "Sana", src: "/avatars/54-sana.svg" },
  { id: "55-devansh", name: "Devansh", src: "/avatars/55-devansh.svg" },
  { id: "56-tasmia", name: "Tasmia", src: "/avatars/56-tasmia.svg" },
  { id: "57-rifat", name: "Rifat", src: "/avatars/57-rifat.svg" },
  { id: "58-dipti", name: "Dipti", src: "/avatars/58-dipti.svg" },
  { id: "59-aman", name: "Aman", src: "/avatars/59-aman.svg" },
  { id: "60-farzana", name: "Farzana", src: "/avatars/60-farzana.svg" },
  { id: "61-samiul", name: "Samiul", src: "/avatars/61-samiul.svg" },
  { id: "62-radhika", name: "Radhika", src: "/avatars/62-radhika.svg" },
  { id: "63-yash", name: "Yash", src: "/avatars/63-yash.svg" },
  { id: "64-orpa", name: "Orpa", src: "/avatars/64-orpa.svg" },
  { id: "65-jubayer", name: "Jubayer", src: "/avatars/65-jubayer.svg" },
  { id: "66-adiba", name: "Adiba", src: "/avatars/66-adiba.svg" },
  { id: "67-pratik", name: "Pratik", src: "/avatars/67-pratik.svg" },
  { id: "68-mehak", name: "Mehak", src: "/avatars/68-mehak.svg" },
  { id: "69-nahid", name: "Nahid", src: "/avatars/69-nahid.svg" },
  { id: "70-kriti", name: "Kriti", src: "/avatars/70-kriti.svg" },
  { id: "71-tawhid", name: "Tawhid", src: "/avatars/71-tawhid.svg" },
  { id: "72-sanaya", name: "Sanaya", src: "/avatars/72-sanaya.svg" },
  { id: "73-sakibul", name: "Sakibul", src: "/avatars/73-sakibul.svg" },
  { id: "74-riya", name: "Riya", src: "/avatars/74-riya.svg" },
  { id: "75-nabil", name: "Nabil", src: "/avatars/75-nabil.svg" },
  { id: "76-swati", name: "Swati", src: "/avatars/76-swati.svg" },
  { id: "77-sohan", name: "Sohan", src: "/avatars/77-sohan.svg" },
  { id: "78-tanvi", name: "Tanvi", src: "/avatars/78-tanvi.svg" },
  { id: "79-akash", name: "Akash", src: "/avatars/79-akash.svg" },
  { id: "80-prisha", name: "Prisha", src: "/avatars/80-prisha.svg" },
] as const;

export type PresetAvatarId = (typeof PRESET_AVATARS)[number]["id"];
const IDS = new Set<string>(PRESET_AVATARS.map((a) => a.id));

export const LEGACY_AVATAR_MAP: Record<string, PresetAvatarId> = {
  lotus: "42-tisha",
  shapla: "50-aisha",
  fish: "47-nafiz",
  boat: "65-jubayer",
  paddy: "73-sakibul",
  kolka: "60-farzana",
  sun: "41-zayan",
  moon: "72-sanaya",
  letter: "44-anika",
  stamp: "79-akash",
  wax: "52-lamia",
  nakshi: "80-prisha",
};

/** Canonical id for a stored value: new id, mapped legacy id, or null. */
export function normalizeAvatarId(value: unknown): PresetAvatarId | null {
  if (typeof value !== "string") return null;
  if (IDS.has(value)) return value as PresetAvatarId;
  return LEGACY_AVATAR_MAP[value] ?? null;
}

export function isPresetAvatarId(value: unknown): value is PresetAvatarId {
  return typeof value === "string" && IDS.has(value);
}

/** Avatar meta for a stored id, resolving legacy motif ids forward. */
export function presetAvatar(id: string | null | undefined) {
  const canonical = normalizeAvatarId(id);
  return PRESET_AVATARS.find((a) => a.id === canonical) ?? null;
}
