// Single stamps only: 1,695 designs. Legacy 100 plus 1,595 Bangladesh
// catalogue singles. Souvenir/mini/se-tenant/FDC/full-pane/multi-stamp images
// and 87 visually similar near-duplicates were removed; see
// docs/stamps-single-report.json. All visible stamp text is Bangla.
// Sources and licence status: docs/stamps-sources.md. Bangladesh stamp image
// licence is NOT VERIFIED (60-year government-work term); never claim free.
import bdStamps from "./stamps-bd.json" with { type: "json" };
import stampAliases from "./stamp-aliases.json" with { type: "json" };
export interface StampDef {
  id: string; nameBn: string; nameEn: string; year: number; theme: string; image: string;
  category?: string; type?: string; issue?: string; faceValue?: string; sourceUrl?: string;
  categoryBn?: string; typeBn?: string; issueBn?: string; faceValueBn?: string;
}
const LEGACY_STAMPS: StampDef[] = [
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
  { id: "bd-51-1972", nameBn: "ভাষা আন্দোলনের শহীদ", nameEn: "Martyrs of Language Movement", year: 1972, theme: "ইতিহাস", image: "/stamps/51.webp" },
  { id: "bd-52-1972", nameBn: "বিজয় দিবসের ঘুঘু", nameEn: "Victory Day Doves", year: 1972, theme: "ইতিহাস", image: "/stamps/52.webp" },
  { id: "bd-53-1973", nameBn: "নকশিকাঁথা", nameEn: "Embroidered Quilt", year: 1973, theme: "ঐতিহ্য", image: "/stamps/53.webp" },
  { id: "bd-54-1973", nameBn: "পাটের খেত", nameEn: "Jute Field", year: 1973, theme: "প্রকৃতি", image: "/stamps/54.webp" },
  { id: "bd-55-1973", nameBn: "কাঁঠাল গাছ", nameEn: "Jackfruit Tree", year: 1973, theme: "প্রকৃতি", image: "/stamps/55.webp" },
  { id: "bd-56-1973", nameBn: "জবা ফুল", nameEn: "Hibiscus Flower", year: 1973, theme: "ফুল", image: "/stamps/56.webp" },
  { id: "bd-57-1973", nameBn: "বাংলার বাঘ", nameEn: "Bengal Tiger", year: 1973, theme: "প্রাণী", image: "/stamps/57.webp" },
  { id: "bd-58-1973", nameBn: "ইলিশ মাছ", nameEn: "Hilsa Fish", year: 1973, theme: "প্রাণী", image: "/stamps/58.webp" },
  { id: "bd-59-1973", nameBn: "বাঁশবন ও শাপলা", nameEn: "Bamboo Grove and Water Lilies", year: 1973, theme: "প্রকৃতি", image: "/stamps/59.webp" },
  { id: "bd-60-1973", nameBn: "চা বাগানে চা তোলা", nameEn: "Tea Picking", year: 1973, theme: "জীবন", image: "/stamps/60.webp" },
  { id: "bd-61-1973", nameBn: "বাঁশের হস্তশিল্প", nameEn: "Wickerwork Handicraft", year: 1973, theme: "ঐতিহ্য", image: "/stamps/61.webp" },
  { id: "bd-62-1973", nameBn: "ষাট গম্বুজ মসজিদ", nameEn: "Sixty Dome Mosque", year: 1973, theme: "ঐতিহ্য", image: "/stamps/62.webp" },
  { id: "bd-63-1974", nameBn: "গর্জনরত বাঘ", nameEn: "Snarling Bengal Tiger", year: 1974, theme: "প্রাণী", image: "/stamps/63.webp" },
  { id: "bd-64-1974", nameBn: "বাঘের ছানা", nameEn: "Tiger Cub", year: 1974, theme: "প্রাণী", image: "/stamps/64.webp" },
  { id: "bd-65-1974", nameBn: "ঝরনায় বাঘ", nameEn: "Tiger in Stream", year: 1974, theme: "প্রাণী", image: "/stamps/65.webp" },
  { id: "bd-66-1977", nameBn: "এশীয় হাতি", nameEn: "Asian Elephant", year: 1977, theme: "প্রাণী", image: "/stamps/66.webp" },
  { id: "bd-67-1978", nameBn: "শাপলা", nameEn: "Shapla Water Lily", year: 1978, theme: "ফুল", image: "/stamps/67.webp" },
  { id: "bd-68-1978", nameBn: "চাঁপা ফুল", nameEn: "Champa Flower", year: 1978, theme: "ফুল", image: "/stamps/68.webp" },
  { id: "bd-69-1978", nameBn: "কৃষ্ণচূড়া", nameEn: "Krishnachura Flower", year: 1978, theme: "ফুল", image: "/stamps/69.webp" },
  { id: "bd-70-1978", nameBn: "কদম ফুল", nameEn: "Kadam Flower", year: 1978, theme: "ফুল", image: "/stamps/70.webp" },
  { id: "bd-71-1981", nameBn: "দোতারা", nameEn: "Dotara", year: 1981, theme: "ঐতিহ্য", image: "/stamps/71.webp" },
  { id: "bd-72-1983", nameBn: "দোয়েল পাখি", nameEn: "Oriental Magpie-robin", year: 1983, theme: "পাখি", image: "/stamps/72.webp" },
  { id: "bd-73-1983", nameBn: "সাদা গলা মাছরাঙা", nameEn: "White-throated Kingfisher", year: 1983, theme: "পাখি", image: "/stamps/73.webp" },
  { id: "bd-74-1983", nameBn: "কাঠঠোকরা", nameEn: "Woodpecker", year: 1983, theme: "পাখি", image: "/stamps/74.webp" },
  { id: "bd-75-1983", nameBn: "সাদা ডানা হাঁস", nameEn: "White-winged Duck", year: 1983, theme: "পাখি", image: "/stamps/75.webp" },
  { id: "bd-76-1983", nameBn: "রুই মাছ", nameEn: "Rohu Fish", year: 1983, theme: "প্রাণী", image: "/stamps/76.webp" },
  { id: "bd-77-1983", nameBn: "কই মাছ", nameEn: "Climbing Perch", year: 1983, theme: "প্রাণী", image: "/stamps/77.webp" },
  { id: "bd-78-1986", nameBn: "জাল ফেলা, সফিউদ্দিন আহমেদ", nameEn: "Fishing Net by Safiuddin Ahmed", year: 1986, theme: "শিল্পকলা", image: "/stamps/78.webp" },
  { id: "bd-79-1986", nameBn: "সুখের প্রত্যাবর্তন, কামরুল হাসান", nameEn: "Happy Return by Quamrul Hassan", year: 1986, theme: "শিল্পকলা", image: "/stamps/79.webp" },
  { id: "bd-80-1986", nameBn: "মই দেওয়া, জয়নুল আবেদিন", nameEn: "Levelling the Plowed Field by Zainul Abedin", year: 1986, theme: "শিল্পকলা", image: "/stamps/80.webp" },
  { id: "bd-81-1987", nameBn: "রিকশা", nameEn: "Rickshaw", year: 1987, theme: "পরিবহন", image: "/stamps/81.webp" },
  { id: "bd-82-1987", nameBn: "প্যাডেল স্টিমার", nameEn: "Paddle Steamer", year: 1987, theme: "পরিবহন", image: "/stamps/82.webp" },
  { id: "bd-83-1987", nameBn: "গরুর গাড়ি", nameEn: "Bullock Cart", year: 1987, theme: "পরিবহন", image: "/stamps/83.webp" },
  { id: "bd-84-1988", nameBn: "ষাট গম্বুজ মসজিদ, বাগেরহাট", nameEn: "Shait Gumbaz Mosque, Bagerhat", year: 1988, theme: "ঐতিহ্য", image: "/stamps/84.webp" },
  { id: "bd-85-1988", nameBn: "পাহাড়পুর বিহার", nameEn: "Paharpur Monastery", year: 1988, theme: "ঐতিহ্য", image: "/stamps/85.webp" },
  { id: "bd-86-1988", nameBn: "কান্তনগর মন্দির", nameEn: "Kantanagar Temple", year: 1988, theme: "ঐতিহ্য", image: "/stamps/86.webp" },
  { id: "bd-87-1988", nameBn: "লালবাগ কেল্লা", nameEn: "Lalbag Fort", year: 1988, theme: "ঐতিহ্য", image: "/stamps/87.webp" },
  { id: "bd-88-1990", nameBn: "আম", nameEn: "Mango", year: 1990, theme: "ফল", image: "/stamps/88.webp" },
  { id: "bd-89-1990", nameBn: "তরমুজ", nameEn: "Watermelon", year: 1990, theme: "ফল", image: "/stamps/89.webp" },
  { id: "bd-90-1990", nameBn: "কাঁঠাল", nameEn: "Jackfruit", year: 1990, theme: "ফল", image: "/stamps/90.webp" },
  { id: "bd-91-1990", nameBn: "ময়ূর প্রজাপতি", nameEn: "Peacock Pansy Butterfly", year: 1990, theme: "প্রাণী", image: "/stamps/91.webp" },
  { id: "bd-92-1990", nameBn: "হলুদ প্রজাপতি", nameEn: "Yellow Orange Tip Butterfly", year: 1990, theme: "প্রাণী", image: "/stamps/92.webp" },
  { id: "bd-93-1990", nameBn: "ঘড়িয়াল", nameEn: "Gharial", year: 1990, theme: "প্রাণী", image: "/stamps/93.webp" },
  { id: "bd-94-1992", nameBn: "তারা মসজিদ", nameEn: "Star Mosque", year: 1992, theme: "ঐতিহ্য", image: "/stamps/94.webp" },
  { id: "bd-95-1994", nameBn: "শঙ্খ ও ঝিনুক", nameEn: "Spiral Shells", year: 1994, theme: "প্রকৃতি", image: "/stamps/95.webp" },
  { id: "bd-96-1994", nameBn: "মুক্তা ও ঝিনুক", nameEn: "Pearls and Oysters", year: 1994, theme: "প্রকৃতি", image: "/stamps/96.webp" },
  { id: "bd-97-1995", nameBn: "শিমুল ফুল", nameEn: "Shimul Flower", year: 1995, theme: "ফুল", image: "/stamps/97.webp" },
  { id: "bd-98-1995", nameBn: "ঝুমকো লতা", nameEn: "Passion Flower", year: 1995, theme: "ফুল", image: "/stamps/98.webp" },
  { id: "bd-99-2000", nameBn: "মৌমাছি", nameEn: "Eastern Honeybee", year: 2000, theme: "প্রাণী", image: "/stamps/99.webp" },
  { id: "bd-100-2000", nameBn: "কোঁচ বক", nameEn: "Indian Pond Heron", year: 2000, theme: "পাখি", image: "/stamps/100.webp" },
];
export const STAMPS: StampDef[] = [
  ...LEGACY_STAMPS.map((s) => ({ ...s, category: "Old collection", type: "Stamp", categoryBn: "পুরোনো সংগ্রহ", typeBn: "একক ডাকটিকিট" })),
  ...(bdStamps as StampDef[]),
];
export const STAMP_COUNT = STAMPS.length;
export const bnDigits = (value: number | string) => String(value).replace(/[0-9]/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);
export const STAMP_YEARS = Array.from(new Set(STAMPS.map((s) => s.year))).sort((a, b) => a - b);
export const STAMP_THEMES = Array.from(new Set(STAMPS.map((s) => s.theme))).sort();
export const STAMP_CATEGORIES = Array.from(new Set(STAMPS.map((s) => s.categoryBn ?? "পুরোনো সংগ্রহ"))).sort();
export const STAMP_TYPES = Array.from(new Set(STAMPS.map((s) => s.typeBn ?? "একক ডাকটিকিট"))).sort();
export function filterStamps(q: string, year: string, theme: string, category: string, type: string): StampDef[] {
  const needle = q.trim().toLowerCase();
  return STAMPS.filter((s) =>
    (year === "all" || s.year === Number(year)) &&
    (theme === "all" || s.theme === theme) &&
    (category === "all" || (s.categoryBn ?? "পুরোনো সংগ্রহ") === category) &&
    (type === "all" || (s.typeBn ?? "একক ডাকটিকিট") === type) &&
    (!needle || `${s.nameBn} ${s.nameEn} ${s.year} ${s.theme} ${s.categoryBn ?? ""} ${s.typeBn ?? ""} ${s.issueBn ?? ""} ${s.faceValueBn ?? ""} ${s.category ?? ""} ${s.type ?? ""} ${s.issue ?? ""} ${s.faceValue ?? ""}`.toLowerCase().includes(needle)));
}
export const STAMP_IDS = STAMPS.map((s) => s.id);
const ALIASES = stampAliases as Record<string, string>;
export function getStamp(id?: string | null): StampDef | null {
  if (!id) return null;
  const canonical = ALIASES[id] ?? id;
  return STAMPS.find((s) => s.id === canonical) ?? null;
}
/** Return up to three canonical ids from the compact persisted stamp value. */
export function normalizeStampIds(value?: string | null, rand: () => number = Math.random): string[] {
  const raw = (value ?? "").trim();
  if (!raw || raw === "random") return [STAMPS[Math.floor(rand() * STAMPS.length)].id];
  const ids = raw.split(/[|,]/).map((part) => getStamp(part.trim())?.id).filter((id): id is string => !!id);
  if (!ids.length) return [STAMPS[Math.floor(rand() * STAMPS.length)].id];
  return Array.from(new Set(ids)).slice(0, 3);
}
/** "random" (or missing/invalid) resolves to a real stamp id at send time.
 * Multiple selected stamps remain compactly stored as a comma-separated value.
 */
export function resolveStampId(id?: string | null, rand: () => number = Math.random): string {
  const raw = (id ?? "").trim();
  if (!raw || raw === "random" || !raw.includes(",") && !raw.includes("|")) {
    const found = getStamp(raw);
    return found ? found.id : STAMPS[Math.floor(rand() * STAMPS.length)].id;
  }
  return normalizeStampIds(raw, rand).join(",");
}
export function isValidStampChoice(id?: string | null): boolean {
  if (id === "random") return true;
  if (typeof id !== "string" || !id.trim()) return false;
  const parts = id.split(/[|,]/).map((part) => part.trim()).filter(Boolean);
  return parts.length > 0 && parts.length <= 3 && parts.every((part) => !!getStamp(part));
}
