// Custom themed auth emails (verify / reset / email-link): ask Identity
// Toolkit REST for the Firebase action link (returnOobLink), rewrite it
// to our own /auth/action letter page, and send a beautiful Bengali-letter
// HTML email through Gmail SMTP. The public Firebase web API key route is
// tried first so no service-account key has to be pasted anywhere; a
// service account is only an optional fallback if one is already set.
// Google documents returnOobLink as requiring an OAuth credential with
// proper permissions, so the API-key attempt may be refused live, in
// which case the caller falls back to plain Firebase mail honestly.
//
// Env (names only, never values in code):
//   NEXT_PUBLIC_FIREBASE_API_KEY   public Firebase web API key (preferred)
//   FIREBASE_SERVICE_ACCOUNT_JSON  optional fallback, raw or base64 JSON
//   SMTP_USER                      Gmail address that sends the letters
//   SMTP_APP_PASSWORD              Gmail app password for SMTP_USER
//   NEXT_PUBLIC_APP_URL            public origin (logo + action page)
//
// Server-only module. No firebase-admin dependency: the service-account
// JWT is signed with node:crypto and SMTP is spoken directly over TLS.
import { createSign } from "node:crypto";
import { connect as tlsConnect } from "node:tls";

export type AuthEmailKind = "verify" | "reset" | "email-link";
export type AuthEmailLang = "bn" | "en";

export const AUTH_EMAIL_ENV_KEYS = [
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "SMTP_USER",
  "SMTP_APP_PASSWORD",
] as const;

export function authEmailConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return authEmailMissingEnv(env).length === 0;
}

export function authEmailMissingEnv(env: NodeJS.ProcessEnv = process.env): string[] {
  const missing: string[] = [];
  // Either credential can ask for the action link; the API key is the
  // no-paste route, the service account is only an optional fallback.
  if (!env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() && !parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT_JSON))
    missing.push("NEXT_PUBLIC_FIREBASE_API_KEY");
  if (!env.SMTP_USER?.trim()) missing.push("SMTP_USER");
  if (!env.SMTP_APP_PASSWORD?.trim()) missing.push("SMTP_APP_PASSWORD");
  return missing;
}

export function appOrigin(env: NodeJS.ProcessEnv = process.env): string {
  const raw = env.NEXT_PUBLIC_APP_URL?.trim() || "https://shareletter.vercel.app";
  return raw.replace(/\/+$/, "");
}

// ---------------------------------------------------------------- copy
interface Copy {
  subject: string;
  eyebrow: string;
  heading: string;
  greeting: (name?: string | null) => string;
  body: string;
  button: string;
  fallbackLabel: string;
  ignore: string;
  signoff: string;
}

const COPY: Record<AuthEmailKind, Record<AuthEmailLang, Copy>> = {
  verify: {
    bn: {
      subject: "Letter Share-এর জন্য আপনার ইমেইল যাচাই করুন",
      eyebrow: "হৃদয়ের ডাকঘর",
      heading: "আপনার ইমেইল যাচাই করুন",
      greeting: (n) => (n ? `প্রিয় ${n},` : "প্রিয় পাঠক,"),
      body: "আপনার ডাকবাক্স খুলতে এই চিঠির বোতামে স্পর্শ করুন। যাচাই শেষ হলেই আপনার নিজের চিঠির ঠিকানা তৈরি হয়ে যাবে।",
      button: "ইমেইল যাচাই করুন",
      fallbackLabel: "বোতাম কাজ না করলে এই লিংকটি খুলুন:",
      ignore: "আপনি যদি এই অ্যাকাউন্ট না খুলে থাকেন, চিঠিটি অগ্রাহ্য করুন।",
      signoff: "আপনার Letter Share টিম",
    },
    en: {
      subject: "Verify your email for Letter Share",
      eyebrow: "হৃদয়ের ডাকঘর",
      heading: "Verify your email",
      greeting: (n) => (n ? `Dear ${n},` : "Dear reader,"),
      body: "Touch the button in this letter to open your mailbox. Once verified, your own letter address will be ready.",
      button: "Verify email",
      fallbackLabel: "If the button does not work, open this link:",
      ignore: "If you did not create this account, please ignore this letter.",
      signoff: "Your Letter Share team",
    },
  },
  reset: {
    bn: {
      subject: "Letter Share-এর পাসওয়ার্ড নতুন করে সেট করুন",
      eyebrow: "হৃদয়ের ডাকঘর",
      heading: "পাসওয়ার্ড নতুন করে সেট করুন",
      greeting: (n) => (n ? `প্রিয় ${n},` : "প্রিয় পাঠক,"),
      body: "আপনার ডাকবাক্সের চাবি বদলাতে এই চিঠির বোতামে স্পর্শ করুন। লিংকটি কিছুক্ষণের মধ্যেই মেয়াদ শেষ হয়ে যাবে।",
      button: "নতুন পাসওয়ার্ড সেট করুন",
      fallbackLabel: "বোতাম কাজ না করলে এই লিংকটি খুলুন:",
      ignore: "আপনি যদি পাসওয়ার্ড বদলাতে না চেয়ে থাকেন, চিঠিটি অগ্রাহ্য করুন। আপনার পুরোনো পাসওয়ার্ডই থাকবে।",
      signoff: "আপনার Letter Share টিম",
    },
    en: {
      subject: "Reset your Letter Share password",
      eyebrow: "হৃদয়ের ডাকঘর",
      heading: "Reset your password",
      greeting: (n) => (n ? `Dear ${n},` : "Dear reader,"),
      body: "Touch the button in this letter to change the key to your mailbox. The link will expire soon.",
      button: "Set a new password",
      fallbackLabel: "If the button does not work, open this link:",
      ignore: "If you did not ask to change your password, ignore this letter. Your old password stays.",
      signoff: "Your Letter Share team",
    },
  },
  "email-link": {
    bn: {
      subject: "Letter Share-এ সাইন ইন করুন",
      eyebrow: "হৃদয়ের ডাকঘর",
      heading: "সাইন ইন করুন",
      greeting: (n) => (n ? `প্রিয় ${n},` : "প্রিয় পাঠক,"),
      body: "পাসওয়ার্ড ছাড়াই ডাকবাক্সে ঢুকতে এই চিঠির বোতামে স্পর্শ করুন। লিংকটি একবারই ব্যবহার করা যাবে।",
      button: "সাইন ইন করুন",
      fallbackLabel: "বোতাম কাজ না করলে এই লিংকটি খুলুন:",
      ignore: "আপনি যদি সাইন ইন করতে না চেয়ে থাকেন, চিঠিটি অগ্রাহ্য করুন।",
      signoff: "আপনার Letter Share টিম",
    },
    en: {
      subject: "Sign in to Letter Share",
      eyebrow: "হৃদয়ের ডাকঘর",
      heading: "Sign in",
      greeting: (n) => (n ? `Dear ${n},` : "Dear reader,"),
      body: "Touch the button in this letter to enter your mailbox without a password. The link can be used once.",
      button: "Sign in",
      fallbackLabel: "If the button does not work, open this link:",
      ignore: "If you did not ask to sign in, please ignore this letter.",
      signoff: "Your Letter Share team",
    },
  },
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// Airmail edge: alternating deep-red / cream / terracotta cells (no gradients,
// email clients strip them anyway). Rich motifs ship as hosted PNGs
// under public/email/ because Gmail strips inline SVG.
function airmailRow(): string {
  const seg = (color: string) =>
    `<td height="8" style="height:8px;background:${color};font-size:0;line-height:0;">&nbsp;</td>`;
  const unit = seg("#A5232C") + seg("#FFF8E9") + seg("#B4552D") + seg("#FFF8E9");
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="table-layout:fixed;"><tr>${unit.repeat(7)}</tr></table>`;
}

export interface RenderedAuthEmail { subject: string; html: string; text: string }

export function renderAuthEmail(opts: {
  kind: AuthEmailKind;
  lang: AuthEmailLang;
  link: string;
  name?: string | null;
  origin?: string;
}): RenderedAuthEmail {
  const origin = (opts.origin || appOrigin()).replace(/\/+$/, "");
  const c = COPY[opts.kind][opts.lang];
  const firstName = opts.name?.trim().split(/\s+/)[0] || null;
  const link = esc(opts.link);
  const asset = (name: string) => `${origin}/email/${name}`;
  const bn = opts.lang === "bn";
  const serif = "Georgia,'Noto Serif Bengali','Hind Siliguri',serif";
  const hand = "'Galada','Noto Serif Bengali',Georgia,serif";
  const html = `<!doctype html>
<html lang="${bn ? "bn" : "en"}" xmlns="http://www.w3.org/1999/xhtml">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">
<title>${esc(c.subject)}</title>
<style>
  @media only screen and (max-width:640px){
    .ls-card{width:100% !important;}
    .ls-pad{padding-left:20px !important;padding-right:20px !important;}
    .ls-stamp{width:132px !important;}
    .ls-corner-cell{display:none !important;}
    .ls-tagline{display:none !important;}
    .ls-stamp-cell{width:140px !important;}
    .ls-brand,.ls-eyebrow{white-space:nowrap !important;}
    .ls-corner{width:52px !important;}
    .ls-heading{font-size:27px !important;}
    .ls-brand{font-size:22px !important;}
  }
  [data-ogsc] .ls-paper{background:#FFFCF2 !important;}
  [data-ogsc] .ls-ink{color:#292421 !important;}
</style></head>
<body style="margin:0;padding:0;background:#F1E4C8;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(c.body)}</div>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="#F1E4C8" style="background:#F1E4C8;">
<tr><td align="center" style="padding:26px 12px 38px 12px;">
<table class="ls-card" role="presentation" cellpadding="0" cellspacing="0" border="0" width="620" style="width:100%;max-width:620px;table-layout:fixed;">
<tr><td>${airmailRow()}</td></tr>
<tr><td class="ls-paper" background="${asset("paper-texture.png")}" bgcolor="#FFFCF2" style="background-color:#FFFCF2;background-image:url('${asset("paper-texture.png")}');border:1px solid #D8C49C;border-top:none;padding:10px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border:2px dashed #C9A86A;">
<tr><td style="padding:6px 0 0 0;"><img src="${asset("nakshi-stitch.png")}" width="100%" alt="" style="display:block;width:100%;height:10px;border:0;"></td></tr>
<tr><td class="ls-pad" style="padding:8px 34px 0 34px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr>
<td class="ls-corner-cell" align="left" valign="top" width="76"><img class="ls-corner" src="${asset("alpana-corner.png")}" width="72" alt="" style="display:block;width:72px;height:auto;border:0;"></td>
<td align="center" valign="middle">
<div class="ls-eyebrow" style="font-family:${hand};font-size:19px;line-height:1.4;color:#A5232C;white-space:nowrap;">${esc(c.eyebrow)}</div>
<div class="ls-brand" style="font-family:${serif};font-size:27px;line-height:1.2;font-weight:bold;color:#292421;letter-spacing:0.4px;white-space:nowrap;">Letter Share</div>
<div class="ls-tagline" style="font-family:Arial,sans-serif;font-size:10px;letter-spacing:3px;color:#75604D;padding-top:5px;">SOME WORDS DESERVE A LETTER</div>
</td>
<td class="ls-stamp-cell" align="right" valign="top" width="202"><img class="ls-stamp" src="${asset("stamp-postmark.png")}" width="198" alt="Letter Share stamp with Dhaka postmark" style="display:block;width:198px;height:auto;border:0;margin-left:auto;"></td>
</tr></table>
</td></tr>
<tr><td class="ls-pad" style="padding:12px 34px 0 34px;"><img src="${asset("alpana-border.png")}" width="100%" alt="" style="display:block;width:100%;height:auto;border:0;"></td></tr>
<tr><td class="ls-pad ls-ink" style="padding:20px 42px 0 42px;color:#292421;">
<h1 class="ls-heading" style="margin:0 0 14px 0;font-family:${serif};font-size:32px;line-height:1.4;font-weight:bold;color:#292421;text-align:center;">${esc(c.heading)}</h1>
<p style="margin:0 0 10px 0;font-family:${hand};font-size:24px;line-height:1.5;color:#A5232C;">${esc(c.greeting(firstName))}</p>
<p style="margin:0 0 26px 0;font-family:${serif};font-size:17px;line-height:1.75;color:#292421;">${esc(c.body)}</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr>
<td align="center" bgcolor="#A5232C" style="background:#A5232C;border:2px solid #8F1B24;border-radius:9px;">
<a href="${link}" style="display:inline-block;padding:16px 42px;font-family:${serif};font-size:19px;font-weight:bold;color:#FFFCF2;text-decoration:none;border-radius:9px;">${esc(c.button)}</a>
</td></tr></table>
<p style="margin:26px 0 6px 0;font-size:13px;line-height:1.6;color:#75604D;font-family:Arial,sans-serif;">${esc(c.fallbackLabel)}</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr>
<td style="border:1px dashed #C9A86A;background:#FFF8E9;padding:11px 14px;font-size:12.5px;line-height:1.6;word-break:break-all;font-family:Arial,sans-serif;"><a href="${link}" style="color:#7A3B22;">${link}</a></td>
</tr></table>
<p style="margin:20px 0 8px 0;font-family:${serif};font-size:15px;line-height:1.7;color:#75604D;">${esc(c.ignore)}</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr>
<td valign="middle">
<p style="margin:0;font-family:${hand};font-size:21px;line-height:1.5;color:#7A3B22;">${esc(c.signoff)}</p>
<p style="margin:2px 0 0 0;font-family:${serif};font-size:13px;color:#75604D;">${bn ? "ঢাকা থেকে, ভালোবাসা সহ" : "From Dhaka, with love"}</p>
</td>
<td align="right" valign="middle" width="84"><img src="${asset("wax-seal.png")}" width="76" alt="" style="display:block;width:76px;height:auto;border:0;margin-left:auto;"></td>
</tr></table>
</td></tr>
<tr><td class="ls-pad" style="padding:20px 42px 4px 42px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="table-layout:fixed;border-top:1px solid #DFCFB3;">
<tr>
<td valign="top" width="56%" style="padding:16px 18px 14px 0;">
<div style="font-family:${hand};font-size:18px;color:#A5232C;">${bn ? "প্রাপক" : "To"}</div>
<div style="border-bottom:1px solid #C9A86A;height:24px;font-family:${serif};font-size:14px;color:#75604D;padding-top:4px;">${esc(firstName || (bn ? "প্রিয় পাঠক" : "Dear reader"))}</div>
<div style="border-bottom:1px solid #DFCFB3;height:24px;"></div>
<div style="border-bottom:1px solid #DFCFB3;height:24px;font-family:Arial,sans-serif;font-size:10px;letter-spacing:2px;color:#A08B6D;padding-top:7px;">${esc(origin.replace(/^https?:\/\//, "").toUpperCase())}</div>
</td>
<td width="1" bgcolor="#DFCFB3" style="width:1px;max-width:1px;padding:0;background:#DFCFB3;font-size:0;line-height:0;">&nbsp;</td>
<td valign="top" width="42%" style="padding:16px 0 14px 18px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="right"><tr>
<td align="center" style="border:2px dashed #A5232C;padding:10px 12px 8px 12px;background:#FFF8E9;">
<img src="${asset("wax-seal.png")}" width="46" alt="" style="display:block;width:46px;height:auto;border:0;margin:0 auto;">
<div style="font-family:${serif};font-size:13px;font-weight:bold;color:#7A3B22;padding-top:5px;white-space:nowrap;">শাপলা ১০</div>
<div style="font-family:Arial,sans-serif;font-size:8.5px;letter-spacing:2px;color:#75604D;">LETTER SHARE</div>
</td></tr></table>
</td>
</tr></table>
</td></tr>
<tr><td class="ls-pad" style="padding:8px 34px 0 34px;"><img src="${asset("alpana-border.png")}" width="100%" alt="" style="display:block;width:100%;height:auto;border:0;"></td></tr>
<tr><td style="padding:4px 10px 8px 10px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr>
<td align="left" valign="bottom"><img class="ls-corner" src="${asset("alpana-corner-bl.png")}" width="58" alt="" style="display:block;width:58px;height:auto;border:0;"></td>
<td align="center" valign="middle"><img src="${asset("nakshi-stitch.png")}" width="180" alt="" style="display:block;width:180px;height:7px;border:0;margin:0 auto;"></td>
<td align="right" valign="bottom"><img class="ls-corner" src="${asset("alpana-corner-br.png")}" width="58" alt="" style="display:block;width:58px;height:auto;border:0;margin-left:auto;"></td>
</tr></table>
</td></tr>
</table>
</td></tr>
<tr><td><img src="${asset("jamdani-footer.png")}" width="100%" alt="" style="display:block;width:100%;height:auto;border:0;"></td></tr>
<tr><td align="center" bgcolor="#5C2418" style="background:#5C2418;border-radius:0 0 12px 12px;padding:18px 20px 20px 20px;">
<div style="font-family:${hand};font-size:21px;line-height:1.5;color:#FFF8E9;">দূরত্ব থাকুক, অনুভূতি নয়।</div>
<div style="font-family:Arial,sans-serif;font-size:12px;color:#E8D7B9;padding-top:5px;">Letter Share &#183; হৃদয়ের ডাকঘর &#183; ${esc(origin.replace(/^https?:\/\//, ""))}</div>
</td></tr>
</table>
</td></tr></table>
</body></html>`;
  const text = [
    `Letter Share · হৃদয়ের ডাকঘর`,
    ``,
    c.heading,
    ``,
    c.greeting(firstName),
    c.body,
    ``,
    `${c.button}: ${opts.link}`,
    ``,
    c.ignore,
    c.signoff,
    ``,
    `দূরত্ব থাকুক, অনুভূতি নয়।`,
  ].join("\n");
  return { subject: c.subject, html, text };
}

// ------------------------------------------------------------ link rewrite
/** Rewrite a Firebase-hosted action link to our /auth/action letter page,
 *  keeping mode / oobCode / apiKey / lang / continueUrl. */
export function rewriteActionLink(firebaseLink: string, origin = appOrigin()): string {
  let url: URL;
  try { url = new URL(firebaseLink); } catch { return firebaseLink; }
  const out = new URL(`${origin.replace(/\/+$/, "")}/auth/action`);
  for (const key of ["mode", "oobCode", "apiKey", "lang", "continueUrl"]) {
    const v = url.searchParams.get(key);
    if (v) out.searchParams.set(key, v);
  }
  if (!out.searchParams.get("oobCode")) return firebaseLink;
  return out.toString();
}

// ------------------------------------------------- Firebase action links
interface ServiceAccount {
  client_email: string;
  private_key: string;
  project_id?: string;
}

export function parseServiceAccount(raw: string | undefined): ServiceAccount | null {
  if (!raw?.trim()) return null;
  const candidates = [raw.trim()];
  try { candidates.push(Buffer.from(raw.trim(), "base64").toString("utf8")); } catch { /* ignore */ }
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as ServiceAccount;
      if (parsed.client_email && parsed.private_key) {
        return { ...parsed, private_key: parsed.private_key.replace(/\\n/g, "\n") };
      }
    } catch { /* try next */ }
  }
  return null;
}

const b64url = (input: string | Buffer) =>
  Buffer.from(input).toString("base64url");

export function buildServiceAccountJwt(
  sa: ServiceAccount,
  nowSeconds = Math.floor(Date.now() / 1000),
): string {
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(JSON.stringify({
    iss: sa.client_email,
    sub: sa.client_email,
    aud: "https://oauth2.googleapis.com/token",
    iat: nowSeconds,
    exp: nowSeconds + 3600,
    scope: "https://www.googleapis.com/auth/identitytoolkit https://www.googleapis.com/auth/firebase",
  }));
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claims}`);
  return `${header}.${claims}.${signer.sign(sa.private_key).toString("base64url")}`;
}

type FetchFn = typeof fetch;

async function googleAccessToken(sa: ServiceAccount, fetchFn: FetchFn): Promise<string> {
  const res = await fetchFn("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: buildServiceAccountJwt(sa),
    }),
  });
  const data = (await res.json().catch(() => ({}))) as { access_token?: string };
  if (!res.ok || !data.access_token)
    throw new Error(`google token exchange failed (${res.status})`);
  return data.access_token;
}

const REQUEST_TYPE: Record<AuthEmailKind, string> = {
  verify: "VERIFY_EMAIL",
  reset: "PASSWORD_RESET",
  "email-link": "EMAIL_SIGNIN",
};

/** Ask Identity Toolkit for the raw action link (returnOobLink) so we can
 *  send our own themed letter instead of the plain Firebase mail.
 *  Route 1 (preferred): public web API key, no service-account paste.
 *  VERIFY_EMAIL also carries the signed-in user's idToken.
 *  Route 2 (optional): service-account OAuth, only if already configured.
 *  Google documents returnOobLink as OAuth-gated, so route 1 can be
 *  refused live; the caller then falls back to plain Firebase mail. */
export async function generateActionLink(opts: {
  kind: AuthEmailKind;
  email: string;
  lang: AuthEmailLang;
  idToken?: string | null;
  env?: NodeJS.ProcessEnv;
  fetchFn?: FetchFn;
}): Promise<string> {
  const env = opts.env ?? process.env;
  const fetchFn = opts.fetchFn ?? fetch;
  const origin = appOrigin(env);
  const payload: Record<string, unknown> = {
    requestType: REQUEST_TYPE[opts.kind],
    email: opts.email,
    continueUrl: `${origin}/auth/action`,
    canHandleCodeInApp: true,
    returnOobLink: true,
  };
  if (opts.kind === "verify" && opts.idToken) payload.idToken = opts.idToken;

  const apiKey = env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
  let apiKeyError: Error | null = null;
  if (apiKey) {
    try {
      const res = await fetchFn(
        `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Firebase-Locale": opts.lang,
          },
          body: JSON.stringify(payload),
        },
      );
      const data = (await res.json().catch(() => ({}))) as {
        oobLink?: string;
        error?: { message?: string };
      };
      if (res.ok && data.oobLink) return rewriteActionLink(data.oobLink, origin);
      apiKeyError = new Error(
        `identity toolkit api-key sendOobCode failed (${res.status}${data.error?.message ? `: ${data.error.message}` : ""})`,
      );
    } catch (err) {
      apiKeyError = err as Error;
    }
  }

  const sa = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  if (!sa) {
    throw apiKeyError ?? new Error("NEXT_PUBLIC_FIREBASE_API_KEY missing");
  }
  const projectId =
    env.FIREBASE_PROJECT_ID?.trim() ||
    env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() ||
    sa.project_id;
  if (!projectId) throw new Error("Firebase project id missing");
  const token = await googleAccessToken(sa, fetchFn);
  const res = await fetchFn(
    `https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/accounts:sendOobCode`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "X-Firebase-Locale": opts.lang,
      },
      body: JSON.stringify(payload),
    },
  );
  const data = (await res.json().catch(() => ({}))) as { oobLink?: string };
  if (!res.ok || !data.oobLink)
    throw new Error(`identity toolkit sendOobCode failed (${res.status})`);
  return rewriteActionLink(data.oobLink, origin);
}

// ------------------------------------------------------------------ SMTP
export function buildMimeMessage(opts: {
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
}): string {
  const boundary = `ls-${Buffer.from(opts.subject + opts.to).toString("hex").slice(0, 24)}`;
  const encodeHeader = (s: string) =>
    /^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s, "utf8").toString("base64")}?=`;
  const b64 = (s: string) =>
    Buffer.from(s, "utf8").toString("base64").replace(/(.{76})/g, "$1\r\n");
  return [
    `From: Letter Share <${opts.from}>`,
    `To: <${opts.to}>`,
    `Subject: ${encodeHeader(opts.subject)}`,
    `MIME-Version: 1.0`,
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    ``,
    `--${boundary}`,
    `Content-Type: text/plain; charset="UTF-8"`,
    `Content-Transfer-Encoding: base64`,
    ``,
    b64(opts.text),
    `--${boundary}`,
    `Content-Type: text/html; charset="UTF-8"`,
    `Content-Transfer-Encoding: base64`,
    ``,
    b64(opts.html),
    `--${boundary}--`,
    ``,
  ].join("\r\n");
}

export type SmtpSendFn = (opts: {
  user: string; password: string; to: string; mime: string;
}) => Promise<void>;

/** Minimal Gmail SMTP over implicit TLS (smtp.gmail.com:465), AUTH LOGIN. */
export const gmailSmtpSend: SmtpSendFn = ({ user, password, to, mime }) =>
  new Promise((resolve, reject) => {
    const socket = tlsConnect(465, "smtp.gmail.com", { servername: "smtp.gmail.com" });
    socket.setTimeout(20_000, () => { socket.destroy(); reject(new Error("smtp timeout")); });
    let buffer = "";
    const queue: Array<{ expect: number; send?: string }> = [
      { expect: 220, send: `EHLO shareletter.vercel.app` },
      { expect: 250, send: `AUTH LOGIN` },
      { expect: 334, send: Buffer.from(user).toString("base64") },
      { expect: 334, send: Buffer.from(password).toString("base64") },
      { expect: 235, send: `MAIL FROM:<${user}>` },
      { expect: 250, send: `RCPT TO:<${to}>` },
      { expect: 250, send: `DATA` },
      { expect: 354, send: `${mime.replace(/\r\n\./g, "\r\n..")}\r\n.` },
      { expect: 250, send: `QUIT` },
      { expect: 221 },
    ];
    let step = 0;
    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      let idx: number;
      while ((idx = buffer.indexOf("\r\n")) >= 0) {
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        if (!/^\d{3} /.test(line)) continue; // multiline continuation
        const code = Number(line.slice(0, 3));
        const current = queue[step];
        if (!current) return;
        if (code !== current.expect) {
          socket.destroy();
          reject(new Error(`smtp step ${step} expected ${current.expect} got ${code}`));
          return;
        }
        step += 1;
        if (current.send) socket.write(`${current.send}\r\n`);
        if (step >= queue.length) { socket.end(); resolve(); }
      }
    });
    socket.on("error", reject);
  });

// ------------------------------------------------------------- orchestrate
export interface SendAuthEmailResult {
  sent: boolean;
  via: "custom" | "fallback";
  reason?: string;
}

/** Prefer the custom themed letter; report fallback honestly so the
 *  client can send the plain Firebase mail instead. Never throws. */
export async function sendCustomAuthEmail(opts: {
  kind: AuthEmailKind;
  email: string;
  lang: AuthEmailLang;
  name?: string | null;
  idToken?: string | null;
  env?: NodeJS.ProcessEnv;
  fetchFn?: FetchFn;
  smtpSend?: SmtpSendFn;
}): Promise<SendAuthEmailResult> {
  const env = opts.env ?? process.env;
  const missing = authEmailMissingEnv(env);
  if (missing.length) {
    console.warn(`[auth-email] custom sender not configured, missing ${missing.join(", ")}; plain Firebase mail fallback`);
    return { sent: false, via: "fallback", reason: `missing ${missing.join(", ")}` };
  }
  try {
    const link = await generateActionLink({ ...opts, env });
    const rendered = renderAuthEmail({
      kind: opts.kind, lang: opts.lang, link, name: opts.name, origin: appOrigin(env),
    });
    const user = env.SMTP_USER!.trim();
    await (opts.smtpSend ?? gmailSmtpSend)({
      user,
      password: env.SMTP_APP_PASSWORD!.trim(),
      to: opts.email,
      mime: buildMimeMessage({ from: user, to: opts.email, ...rendered }),
    });
    return { sent: true, via: "custom" };
  } catch (err) {
    console.warn(`[auth-email] custom send failed (${(err as Error).message}); plain Firebase mail fallback`);
    return { sent: false, via: "fallback", reason: (err as Error).message };
  }
}
