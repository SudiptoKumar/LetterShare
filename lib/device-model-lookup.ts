// Server-side instant model-code -> marketing-name conversion.
// Dataset: bsthen/device-models (Apache-2.0), auto-updated daily from
// Google Play's supported-devices CSV. Cached in-process for 24h; the
// code itself is the fallback only when the dataset has no name.
import { normalizeDeviceModel } from "./device-models.ts";

const DATASET_URL = "https://cdn.jsdelivr.net/gh/bsthen/device-models/devices.json";
let cache: { at: number; map: Map<string, string> } | null = null;

export function marketingNameFromDataset(data: unknown, code: string): string | null {
  if (!data || typeof data !== "object") return null;
  const wanted = code.trim().toLowerCase();
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    if (key.toLowerCase() !== wanted || !value || typeof value !== "object") continue;
    const { brand, name } = value as { brand?: unknown; name?: unknown };
    const cleanName = typeof name === "string" ? name.trim() : "";
    const cleanBrand = typeof brand === "string" ? brand.trim() : "";
    if (!cleanName || cleanName.toLowerCase() === wanted) return null;
    return cleanBrand && !cleanName.toLowerCase().startsWith(cleanBrand.toLowerCase())
      ? `${cleanBrand} ${cleanName}` : cleanName;
  }
  return null;
}

export async function resolveDeviceModelName(
  raw: unknown,
  fetchFn: typeof fetch = fetch,
): Promise<string | null> {
  const local = normalizeDeviceModel(raw);
  if (!local) return null;
  // Already a marketing name from the local map / browser.
  if (local !== (typeof raw === "string" ? raw.trim() : "")) return local;
  try {
    if (!cache || Date.now() - cache.at > 24 * 60 * 60_000) {
      const res = await fetchFn(DATASET_URL, { signal: AbortSignal.timeout(4000) });
      if (!res.ok) return local;
      const data = await res.json();
      const map = new Map<string, string>();
      if (data && typeof data === "object") {
        for (const key of Object.keys(data as Record<string, unknown>)) {
          const name = marketingNameFromDataset({ [key]: (data as Record<string, unknown>)[key] }, key);
          if (name) map.set(key.toLowerCase(), name);
        }
      }
      cache = { at: Date.now(), map };
    }
    return cache.map.get(local.toLowerCase()) ?? local;
  } catch {
    return local;
  }
}
