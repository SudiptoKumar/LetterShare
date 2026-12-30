// Real old stamp collection. 7 supplied by Karn (1971 Bangladesh first issue)
// + 43 public-domain Wikimedia Commons stamps of British India / Pakistan era
// (Bengal was part of both). Sources: docs/stamps-sources.md. All free.
export interface StampDef { id: string; nameBn: string; nameEn: string; year: number; theme: string; image: string; }
export const STAMPS: StampDef[] = [
  { id: "bd-flag-1971", nameBn: "স্বাধীনতার পতাকা", nameEn: "Flag of Independence", year: 1971, theme: "মুক্তিযুদ্ধ", image: "/stamps/01.webp" },
  { id: "bd-support-1971", nameBn: "বাংলাদেশকে সমর্থন করুন", nameEn: "Support Bangla Desh", year: 1971, theme: "মুক্তিযুদ্ধ", image: "/stamps/02.webp" },
  { id: "bd-du-massacre-1971", nameBn: "ঢাকা বিশ্ববিদ্যালয়ে হত্যাকাণ্ড", nameEn: "Massacre at Dacca University", year: 1971, theme: "মুক্তিযুদ্ধ", image: "/stamps/03.webp" },
  { id: "bd-75-million-1971", nameBn: "সাড়ে সাত কোটি মানুষের দেশ", nameEn: "Nation of 75 Million People", year: 1971, theme: "মুক্তিযুদ্ধ", image: "/stamps/04.webp" },
  { id: "bd-proclamation-1971", nameBn: "স্বাধীন সরকারের ঘোষণা", nameEn: "Proclamation of Independent Government", year: 1971, theme: "মুক্তিযুদ্ধ", image: "/stamps/05.webp" },
  { id: "bd-map-1971", nameBn: "বাংলাদেশের মানচিত্র", nameEn: "Map of Bangla Desh", year: 1971, theme: "মুক্তিযুদ্ধ", image: "/stamps/06.webp" },
  { id: "bd-election-1971", nameBn: "১৯৭০-এর নির্বাচন, ৯৮ শতাংশ", nameEn: "Election 1970, 98 Percent", year: 1971, theme: "মুক্তিযুদ্ধ", image: "/stamps/07.webp" },
  { id: "old-08-1854", nameBn: "রানি ভিক্টোরিয়া", nameEn: "Queen Victoria (1854)", year: 1854, theme: "ব্রিটিশ ভারত", image: "/stamps/08.webp" },
  { id: "old-09-1854", nameBn: "রানি ভিক্টোরিয়া", nameEn: "Queen Victoria (1854)", year: 1854, theme: "ব্রিটিশ ভারত", image: "/stamps/09.webp" },
  { id: "old-10-1854", nameBn: "রানি ভিক্টোরিয়া", nameEn: "Queen Victoria (1854)", year: 1854, theme: "ব্রিটিশ ভারত", image: "/stamps/10.webp" },
  { id: "old-11-1854", nameBn: "রানি ভিক্টোরিয়া", nameEn: "Queen Victoria (1854)", year: 1854, theme: "ব্রিটিশ ভারত", image: "/stamps/11.webp" },
  { id: "old-12-1855", nameBn: "রানি ভিক্টোরিয়া", nameEn: "Queen Victoria (1855)", year: 1855, theme: "ব্রিটিশ ভারত", image: "/stamps/12.webp" },
  { id: "old-13-1866", nameBn: "রানি ভিক্টোরিয়া", nameEn: "Queen Victoria (1866)", year: 1866, theme: "ব্রিটিশ ভারত", image: "/stamps/13.webp" },
  { id: "old-14-1876", nameBn: "রানি ভিক্টোরিয়া", nameEn: "Queen Victoria (1876)", year: 1876, theme: "ব্রিটিশ ভারত", image: "/stamps/14.webp" },
  { id: "old-15-1882", nameBn: "রানি ভিক্টোরিয়া", nameEn: "Queen Victoria (1882)", year: 1882, theme: "ব্রিটিশ ভারত", image: "/stamps/15.webp" },
  { id: "old-16-1902", nameBn: "রাজা সপ্তম এডওয়ার্ড", nameEn: "King Edward VII (1902)", year: 1902, theme: "রাজকীয় ভারত", image: "/stamps/16.webp" },
  { id: "old-17-1902", nameBn: "রাজা সপ্তম এডওয়ার্ড", nameEn: "King Edward VII (1902)", year: 1902, theme: "রাজকীয় ভারত", image: "/stamps/17.webp" },
  { id: "old-18-1902", nameBn: "রাজা সপ্তম এডওয়ার্ড", nameEn: "King Edward VII (1902)", year: 1902, theme: "রাজকীয় ভারত", image: "/stamps/18.webp" },
  { id: "old-19-1913", nameBn: "ভারতের রাজমুকুটে রাজা পঞ্চম জর্জ", nameEn: "King George V wearing Imperial Crown of India (1913)", year: 1913, theme: "রাজকীয় ভারত", image: "/stamps/19.webp" },
  { id: "old-20-1926", nameBn: "ভারতের রাজমুকুটে রাজা পঞ্চম জর্জ", nameEn: "King George V wearing Imperial Crown of India (1926)", year: 1926, theme: "রাজকীয় ভারত", image: "/stamps/20.webp" },
  { id: "old-21-1926", nameBn: "ভারতের রাজমুকুটে রাজা পঞ্চম জর্জ", nameEn: "King George V wearing Imperial Crown of India (1926)", year: 1926, theme: "রাজকীয় ভারত", image: "/stamps/21.webp" },
  { id: "old-22-1926", nameBn: "ভারতের রাজমুকুটে রাজা পঞ্চম জর্জ", nameEn: "King George V wearing Imperial Crown of India (1926)", year: 1926, theme: "রাজকীয় ভারত", image: "/stamps/22.webp" },
  { id: "old-23-1935", nameBn: "অমৃতসরের স্বর্ণমন্দির", nameEn: "Golden Temple Amritsar (1935)", year: 1935, theme: "রাজকীয় ভারত", image: "/stamps/23.webp" },
  { id: "old-24-1949", nameBn: "কোনার্কের ঘোড়া", nameEn: "Konarak Horse (1949)", year: 1949, theme: "ঐতিহ্য", image: "/stamps/24.webp" },
  { id: "old-25-1949", nameBn: "বোধিসত্ত্ব", nameEn: "Bodhisattva (1949)", year: 1949, theme: "ঐতিহ্য", image: "/stamps/25.webp" },
  { id: "old-26-1949", nameBn: "সাঁচি স্তূপ", nameEn: "Sanchi Stupa (1949)", year: 1949, theme: "ঐতিহ্য", image: "/stamps/26.webp" },
  { id: "old-27-1949", nameBn: "চিতোরগড়ের বিজয়স্তম্ভ", nameEn: "Victory Tower Chittorgarh (1949)", year: 1949, theme: "ঐতিহ্য", image: "/stamps/27.webp" },
  { id: "old-28-1949", nameBn: "দিল্লির লালকেল্লা", nameEn: "Red Fort Delhi (1949)", year: 1949, theme: "ঐতিহ্য", image: "/stamps/28.webp" },
  { id: "old-29-1949", nameBn: "নটরাজ", nameEn: "Nataraja (1949)", year: 1949, theme: "ঐতিহ্য", image: "/stamps/29.webp" },
  { id: "old-30-1949", nameBn: "ভুবনেশ্বর", nameEn: "Bhuvanesvara (1949)", year: 1949, theme: "ঐতিহ্য", image: "/stamps/30.webp" },
  { id: "old-31-1949", nameBn: "বোধগয়ার মন্দির", nameEn: "Bodh Gaya Temple (1949)", year: 1949, theme: "ঐতিহ্য", image: "/stamps/31.webp" },
  { id: "old-32-1949", nameBn: "আগ্রার তাজমহল", nameEn: "Taj Mahal Agra (1949)", year: 1949, theme: "ঐতিহ্য", image: "/stamps/32.webp" },
  { id: "old-33-1949", nameBn: "দিল্লির কুতুব মিনার", nameEn: "Qutb Minar Delhi (1949)", year: 1949, theme: "ঐতিহ্য", image: "/stamps/33.webp" },
  { id: "old-34-1949", nameBn: "অজন্তা চিত্র", nameEn: "Ajanta Panel (1949)", year: 1949, theme: "ঐতিহ্য", image: "/stamps/34.webp" },
  { id: "old-35-1949", nameBn: "ত্রিমূর্তি", nameEn: "Trimurti (1949)", year: 1949, theme: "ঐতিহ্য", image: "/stamps/35.webp" },
  { id: "old-36-1952", nameBn: "কবির", nameEn: "Kabir (1952)", year: 1952, theme: "ঐতিহ্য", image: "/stamps/36.webp" },
  { id: "old-37-1952", nameBn: "তুলসীদাস", nameEn: "Tulasidas (1952)", year: 1952, theme: "ঐতিহ্য", image: "/stamps/37.webp" },
  { id: "old-38-1952", nameBn: "মীরা", nameEn: "Meera (1952)", year: 1952, theme: "ঐতিহ্য", image: "/stamps/38.webp" },
  { id: "old-39-1952", nameBn: "সূরদাস", nameEn: "Surdas (1952)", year: 1952, theme: "ঐতিহ্য", image: "/stamps/39.webp" },
  { id: "old-40-1952", nameBn: "গালিব", nameEn: "Ghalib (1952)", year: 1952, theme: "ঐতিহ্য", image: "/stamps/40.webp" },
  { id: "old-41-1952", nameBn: "রবীন্দ্রনাথ ঠাকুর", nameEn: "Tagore (1952)", year: 1952, theme: "ঐতিহ্য", image: "/stamps/41.webp" },
  { id: "old-42-1948", nameBn: "আমিরদের সমাধি", nameEn: "The tombs of the Amirs (1948)", year: 1948, theme: "পাকিস্তান আমল", image: "/stamps/42.webp" },
  { id: "old-43-1948", nameBn: "সাদিকগড়ের মসজিদ", nameEn: "Mosque in Sadiq Garh (1948)", year: 1948, theme: "পাকিস্তান আমল", image: "/stamps/43.webp" },
  { id: "old-44-1948", nameBn: "দেরাওয়ার দুর্গ", nameEn: "Fort Derawar (1948)", year: 1948, theme: "পাকিস্তান আমল", image: "/stamps/44.webp" },
  { id: "old-45-1948", nameBn: "নূর মহল প্রাসাদ", nameEn: "Nur Mahal Palace (1948)", year: 1948, theme: "পাকিস্তান আমল", image: "/stamps/45.webp" },
  { id: "old-46-1948", nameBn: "সাদিকগড় প্রাসাদ", nameEn: "Sadiq Garh Palace (1948)", year: 1948, theme: "পাকিস্তান আমল", image: "/stamps/46.webp" },
  { id: "old-47-1948", nameBn: "১৮৪৮ ও ১৯৪৮-এর সৈনিক", nameEn: "Soldiers of 1848 and 1948 (1948)", year: 1948, theme: "পাকিস্তান আমল", image: "/stamps/47.webp" },
  { id: "old-48-1954", nameBn: "১৮৫৪-এর ডাক পরিবহন", nameEn: "Mail transport 1854 (1954)", year: 1954, theme: "ঐতিহ্য", image: "/stamps/48.webp" },
  { id: "old-49-1852", nameBn: "ইস্ট ইন্ডিয়া কোম্পানির বণিক চিহ্ন", nameEn: "Merchants’ Mark of the British East India Company (1852)", year: 1852, theme: "ব্রিটিশ ভারত", image: "/stamps/49.webp" },
  { id: "old-50-1923", nameBn: "ভারতের রাজমুকুটে রাজা পঞ্চম জর্জ", nameEn: "King George V wearing Imperial Crown of India (1923)", year: 1923, theme: "রাজকীয় ভারত", image: "/stamps/50.webp" },
];
export const STAMP_IDS = STAMPS.map((s) => s.id);
export function getStamp(id?: string | null): StampDef | null {
  if (!id) return null;
  return STAMPS.find((s) => s.id === id) ?? null;
}
/** "random" (or missing/invalid) resolves to a real stamp id at send time. */
export function resolveStampId(id?: string | null, rand: () => number = Math.random): string {
  const found = getStamp(id);
  if (found) return found.id;
  return STAMPS[Math.floor(rand() * STAMPS.length)].id;
}
export function isValidStampChoice(id?: string | null): boolean {
  return id === "random" || !!getStamp(id);
}
