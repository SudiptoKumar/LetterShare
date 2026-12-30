/** Canonical public origin. Every generated public link uses this domain;
 * localhost is kept only for local development. */
export const CANONICAL_SITE_URL = "https://lettershare.vercel.app";

function localOrigin(raw?: string): string | null {
  if (!raw?.trim()) return null;
  try {
    const u = new URL(raw.trim());
    if (u.hostname === "localhost" || u.hostname === "127.0.0.1") return u.origin;
  } catch {
    return null;
  }
  return null;
}

export function siteOrigin(env?: Record<string, string | undefined>): string {
  return (
    localOrigin(env?.NEXT_PUBLIC_SITE_URL) ||
    localOrigin(process.env.NEXT_PUBLIC_SITE_URL) ||
    CANONICAL_SITE_URL
  );
}

/** Browser origin mapped to canonical (localhost kept for dev). */
export function canonicalOrigin(currentOrigin?: string): string {
  if (!currentOrigin) return siteOrigin();
  return localOrigin(currentOrigin) || CANONICAL_SITE_URL;
}

export function canonicalUrl(path = "/", currentOrigin?: string): string {
  return new URL(path, `${canonicalOrigin(currentOrigin)}/`).toString();
}
