// Conservative user-agent model labels for sender-consented hints.
// A browser may omit the model entirely, so null is the honest result.
const MODEL_NAMES: Record<string, string> = {
  "SM-G991B": "Samsung Galaxy S21",
  "SM-G996B": "Samsung Galaxy S21+",
  "SM-G998B": "Samsung Galaxy S21 Ultra",
  "SM-S901B": "Samsung Galaxy S22",
  "SM-S906B": "Samsung Galaxy S22+",
  "SM-S908B": "Samsung Galaxy S22 Ultra",
  "SM-S911B": "Samsung Galaxy S23",
  "SM-S916B": "Samsung Galaxy S23+",
  "SM-S918B": "Samsung Galaxy S23 Ultra",
  "SM-S921B": "Samsung Galaxy S24",
  "SM-S926B": "Samsung Galaxy S24+",
  "SM-S928B": "Samsung Galaxy S24 Ultra",
  "SM-A525F": "Samsung Galaxy A52",
  "SM-A536B": "Samsung Galaxy A53",
  "SM-A546B": "Samsung Galaxy A54",
  "SM-M526B": "Samsung Galaxy M52 5G",
  "M2012K11AG": "POCO F3",
  "2201117TG": "Xiaomi 11 Lite 5G NE",
  "2201116SG": "Xiaomi 11T",
  "2201123G": "Xiaomi 12 Pro",
  "2210132G": "Xiaomi 13 Pro",
  "2312DRA50G": "Xiaomi 14",
  "22101316UG": "Xiaomi 12T Pro",
  "LE2123": "OnePlus 9 Pro",
  "NE2213": "OnePlus 10 Pro",
  "CPH2449": "OnePlus 11",
  "CPH2581": "OnePlus 12",
  "Pixel 6": "Google Pixel 6",
  "Pixel 7": "Google Pixel 7",
  "Pixel 8": "Google Pixel 8",
  "Pixel 9": "Google Pixel 9",
};

function cleanModel(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  if (!value || value.length > 80 || /https?:\/|@|\b(?:ip|lat|lng|email|phone|address)\b/i.test(value)) return null;
  return value;
}

/** Map a Client-Hints model or a UA model token to a human label. */
export function normalizeDeviceModel(raw: unknown, userAgent?: string | null): string | null {
  const direct = cleanModel(raw);
  const ua = typeof userAgent === "string" ? userAgent : "";
  const paren = ua.match(/\(([^)]*)\)/)?.[1] ?? "";
  const uaTokens = paren.split(";").map((t) => t.trim().replace(/\s+Build\/.*$/i, ""))
    .filter((t) => t && !/^(Linux|Android.*|wv|K|U|en[-_].*|Mobile|AppleWebKit.*)$/i.test(t));
  const candidates = [direct, ...(ua.match(/(?:SM-[A-Z0-9-]+|[0-9]{4}[A-Z]{2,5}G|CPH\d{4}|(?:LE|NE)\d{4,5}|Pixel \d+(?: Pro|a| XL)?)/g) ?? []), ...uaTokens];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const mapped = MODEL_NAMES[candidate.toUpperCase()] ?? MODEL_NAMES[candidate] ?? candidate;
    // Generic Android tokens are not a phone model and should stay unknown.
    if (/^(Android|Mobile|wv|K|Build|en[-_])/i.test(mapped)) continue;
    return cleanModel(mapped);
  }
  if (/iPad/i.test(ua)) return "Apple iPad";
  if (/iPhone/i.test(ua)) return "Apple iPhone";
  return null;
}
