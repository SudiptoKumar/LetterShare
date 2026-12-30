/** Canonical public origin. Legacy shareletter domain stays working,
 * but every generated link, share, OG and auth action uses canonical. */
export const CANONICAL_SITE_URL = "https://lettershare.vercel.app";
export const LEGACY_SITE_URL = "https://shareletter.vercel.app";

export function siteOrigin(env?: Record<string, string | undefined>): string {
  const raw =
    env?.NEXT_PUBLIC_SITE_URL?.trim() ||
    env?.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    CANONICAL_SITE_URL;
  return raw.replace(/\/+$/, "");
}

/** Browser origin mapped to canonical (localhost/preview kept for dev). */
export function canonicalOrigin(currentOrigin?: string): string {
  if (!currentOrigin) return siteOrigin();
  try {
    const u = new URL(currentOrigin);
    if (u.hostname === "localhost" || u.hostname === "127.0.0.1") return u.origin;
    if (u.origin === LEGACY_SITE_URL || u.origin === CANONICAL_SITE_URL) return CANONICAL_SITE_URL;
    return u.origin;
  } catch {
    return siteOrigin();
  }
}

export function canonicalUrl(path = "/", currentOrigin?: string): string {
  return new URL(path, `${canonicalOrigin(currentOrigin)}/`).toString();
}
