"use client";
// Firebase Auth on the client: login only. Letters, profiles and every
// other record stay in Neon; after Firebase sign-in we exchange the ID
// token at /api/auth/firebase for the Letter Share session cookie.
//
// The SDK is imported lazily so pages that never sign in do not carry it.
// When the NEXT_PUBLIC_FIREBASE_* values are missing, firebaseConfigured
// is false and the auth pages show an honest setup message plus the
// temporary legacy email login instead of pretending Firebase works.
import type { Auth, User as FirebaseUser } from "firebase/auth";
import { canonicalOrigin } from "@/lib/site";

export const FIREBASE_ENV_KEYS = [
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
  "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
  "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
] as const;

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
};

export const firebaseMissingEnv: string[] = [
  !config.apiKey && "NEXT_PUBLIC_FIREBASE_API_KEY",
  !config.authDomain && "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  !config.projectId && "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  !config.appId && "NEXT_PUBLIC_FIREBASE_APP_ID",
  !config.messagingSenderId && "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
  !config.storageBucket && "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
].filter(Boolean) as string[];

export const firebaseConfigured = firebaseMissingEnv.length === 0;

let authPromise: Promise<Auth> | null = null;

export async function getFirebaseAuth(lang: "bn" | "en" = "bn"): Promise<Auth> {
  if (!firebaseConfigured)
    throw new Error("Firebase is not set up yet. Missing: " + firebaseMissingEnv.join(", "));
  if (!authPromise) {
    authPromise = (async () => {
      const [{ initializeApp, getApps }, { getAuth }] = await Promise.all([
        import("firebase/app"),
        import("firebase/auth"),
      ]);
      const app = getApps()[0] ?? initializeApp(config as Record<string, string>);
      return getAuth(app);
    })();
  }
  const auth = await authPromise;
  // Firebase sends its letters in this language when a template exists.
  auth.languageCode = lang === "bn" ? "bn" : "en";
  return auth;
}

const actionSettings = () => ({
  // Custom old-letter handler page (verify / reset / email-link).
  url: `${canonicalOrigin(window.location.origin)}/auth/action`,
  handleCodeInApp: true,
});

export async function signInWithEmail(email: string, password: string, lang: "bn" | "en") {
  const auth = await getFirebaseAuth(lang);
  const { signInWithEmailAndPassword } = await import("firebase/auth");
  return (await signInWithEmailAndPassword(auth, email, password)).user;
}

/** Prefer our custom Bengali-letter email from the server; false means
 *  the caller should send the plain Firebase mail as fallback. */
async function tryCustomAuthEmail(
  kind: "verify" | "reset" | "email-link",
  email: string,
  lang: "bn" | "en",
  name?: string | null,
  idToken?: string | null,
): Promise<boolean> {
  try {
    const res = await fetch("/api/auth/email", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, email, lang, name: name ?? undefined, idToken: idToken ?? undefined }),
    });
    const data = await res.json().catch(() => ({}));
    return res.ok && data?.sent === true && data?.via === "custom";
  } catch {
    return false;
  }
}

export async function signUpWithEmail(email: string, password: string, lang: "bn" | "en") {
  const auth = await getFirebaseAuth(lang);
  const { createUserWithEmailAndPassword, sendEmailVerification } = await import("firebase/auth");
  const user = (await createUserWithEmailAndPassword(auth, email, password)).user;
  if (!(await tryCustomAuthEmail("verify", email, lang, user.displayName, await user.getIdToken().catch(() => null))))
    await sendEmailVerification(user, actionSettings());
  return user;
}

export async function resendVerification(lang: "bn" | "en") {
  const auth = await getFirebaseAuth(lang);
  if (!auth.currentUser) throw new Error("not-signed-in");
  const email = auth.currentUser.email;
  if (email && (await tryCustomAuthEmail("verify", email, lang, auth.currentUser.displayName, await auth.currentUser.getIdToken().catch(() => null))))
    return;
  const { sendEmailVerification } = await import("firebase/auth");
  await sendEmailVerification(auth.currentUser, actionSettings());
}

export async function signInWithGoogle(lang: "bn" | "en") {
  const auth = await getFirebaseAuth(lang);
  const { GoogleAuthProvider, signInWithPopup } = await import("firebase/auth");
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return (await signInWithPopup(auth, provider)).user;
}

export const EMAIL_LINK_STORAGE_KEY = "lettershare-email-link-email";
export const PENDING_USERNAME_KEY = "lettershare-pending-username";

export async function sendSignInLink(email: string, lang: "bn" | "en") {
  if (!(await tryCustomAuthEmail("email-link", email, lang))) {
    const auth = await getFirebaseAuth(lang);
    const { sendSignInLinkToEmail } = await import("firebase/auth");
    await sendSignInLinkToEmail(auth, email, {
      url: `${canonicalOrigin(window.location.origin)}/auth/action`,
      handleCodeInApp: true,
    });
  }
  try { window.localStorage.setItem(EMAIL_LINK_STORAGE_KEY, email); } catch { /* private mode */ }
}

export async function sendResetEmail(email: string, lang: "bn" | "en") {
  if (await tryCustomAuthEmail("reset", email, lang)) return;
  const auth = await getFirebaseAuth(lang);
  const { sendPasswordResetEmail } = await import("firebase/auth");
  await sendPasswordResetEmail(auth, email, actionSettings());
}

export async function currentFirebaseUser(lang: "bn" | "en"): Promise<FirebaseUser | null> {
  if (!firebaseConfigured) return null;
  const auth = await getFirebaseAuth(lang);
  if (auth.currentUser) return auth.currentUser;
  const { onAuthStateChanged } = await import("firebase/auth");
  return new Promise((resolve) => {
    const stop = onAuthStateChanged(auth, (user) => { stop(); resolve(user); });
    setTimeout(() => { stop(); resolve(auth.currentUser); }, 4000);
  });
}

export async function firebaseSignOut(lang: "bn" | "en" = "bn") {
  if (!firebaseConfigured) return;
  try {
    const auth = await getFirebaseAuth(lang);
    const { signOut } = await import("firebase/auth");
    await signOut(auth);
  } catch { /* session cookie logout still happens server side */ }
}

export interface ExchangeResult {
  needsUsername?: boolean;
  email?: string;
  name?: string | null;
  user?: unknown;
  profile?: unknown;
}

/** Trade a fresh Firebase ID token for the Letter Share session cookie. */
export async function exchangeSession(
  user: FirebaseUser,
  extra: { username?: string; displayName?: string } = {},
): Promise<ExchangeResult> {
  const idToken = await user.getIdToken(true);
  const res = await fetch("/api/auth/firebase", {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken, ...extra }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || `Sign-in failed (${res.status})`) as Error & { code?: string; status?: number };
    err.code = data?.code;
    err.status = res.status;
    throw err;
  }
  return data as ExchangeResult;
}

/** Friendly Bangla/English text for Firebase Auth error codes. */
export function firebaseErrorText(err: unknown, lang: "bn" | "en"): string {
  const code = (err as { code?: string })?.code ?? "";
  const bn = lang === "bn";
  const table: Record<string, [string, string]> = {
    "auth/invalid-email": ["ইমেইল ঠিকানাটি ঠিক মনে হচ্ছে না।", "That email address does not look right."],
    "auth/missing-password": ["পাসওয়ার্ড দিন।", "Please enter your password."],
    "auth/weak-password": ["পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে। আরও শক্ত পাসওয়ার্ড বেছে নিন।", "Password must be at least 6 characters. Please choose a stronger one."],
    "auth/email-already-in-use": ["এই ইমেইলে আগে থেকেই অ্যাকাউন্ট আছে। সাইন ইন করুন।", "An account with this email already exists. Please sign in."],
    "auth/invalid-credential": ["ইমেইল বা পাসওয়ার্ড ঠিক নয়।", "Email or password is not correct."],
    "auth/user-not-found": ["ইমেইল বা পাসওয়ার্ড ঠিক নয়।", "Email or password is not correct."],
    "auth/wrong-password": ["ইমেইল বা পাসওয়ার্ড ঠিক নয়।", "Email or password is not correct."],
    "auth/user-disabled": ["এই অ্যাকাউন্টটি বন্ধ করা হয়েছে।", "This account has been disabled."],
    "auth/too-many-requests": ["অনেকবার চেষ্টা হয়েছে। একটু পরে আবার চেষ্টা করুন।", "Too many attempts. Please wait a little and try again."],
    "auth/network-request-failed": ["নেটওয়ার্ক সমস্যা। সংযোগ দেখে আবার চেষ্টা করুন।", "Network problem. Check your connection and try again."],
    "auth/popup-closed-by-user": ["Google সাইন ইন বন্ধ করা হয়েছে। আবার চেষ্টা করুন।", "Google sign-in was closed. Please try again."],
    "auth/popup-blocked": ["ব্রাউজার Google উইন্ডোটি আটকে দিয়েছে। পপ-আপ অনুমতি দিয়ে আবার চেষ্টা করুন।", "Your browser blocked the Google window. Allow pop-ups and try again."],
    "auth/cancelled-popup-request": ["আবার চেষ্টা করুন।", "Please try again."],
    "auth/account-exists-with-different-credential": ["এই ইমেইল অন্য পদ্ধতিতে খোলা। সেই পদ্ধতিতে সাইন ইন করুন।", "This email was registered with a different method. Sign in with that method."],
    "auth/invalid-action-code": ["এই লিংকটির মেয়াদ শেষ বা আগেই ব্যবহার হয়েছে। নতুন লিংক চান।", "This link has expired or was already used. Please request a new one."],
    "auth/expired-action-code": ["এই লিংকটির মেয়াদ শেষ। নতুন লিংক চান।", "This link has expired. Please request a new one."],
    "auth/operation-not-allowed": ["এই সাইন ইন পদ্ধতিটি এখনো চালু হয়নি।", "This sign-in method is not enabled yet."],
    "auth/unauthorized-domain": ["এই ওয়েবসাইটের ঠিকানা Firebase-এ অনুমোদিত নয়। সেটআপ দেখুন।", "This website address is not authorised in Firebase yet. Check the setup."],
    "email_unverified": ["আগে ইমেইল যাচাই করুন। আমরা যে যাচাই চিঠি পাঠিয়েছি, সেটি খুলুন।", "Please verify your email first. Open the verification letter we sent."],
  };
  if (table[code]) return bn ? table[code][0] : table[code][1];
  const message = (err as { message?: string })?.message || "";
  // Firebase occasionally sends a raw internal DB timeout instead of a
  // friendly auth code. Never expose that provider diagnostic in the UI.
  if (code === "auth/internal-error" || /DB_TIMEOUT|internal AuthError|auth\/internal-error/i.test(message)) {
    return bn
      ? "সাইন-ইন সেবা এই মুহূর্তে সাড়া দিচ্ছে না। একটু পরে আবার চেষ্টা করুন।"
      : "The sign-in service is temporarily unavailable. Please try again in a moment.";
  }
  return message || (bn ? "কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।" : "Something went wrong. Please try again.");
}
