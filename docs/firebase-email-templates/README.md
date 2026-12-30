# Firebase setup for Letter Share (Karn, console steps)

Firebase is **login only**. Letters, profiles, hints and everything else
stay in Neon. There is no service-account key and no Firebase database.

## 1. Create the Firebase project and web app

1. Open <https://console.firebase.google.com> and create a project
   (for example `letter-share`). Google Analytics is optional; skip it.
2. In the project, add a **Web app** (`</>` icon), name it `Letter Share`.
3. Copy the `firebaseConfig` values into the host env (Vercel project
   settings, and `.env.local` for local work). See `.env.example`:
   `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`,
   `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`,
   `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`,
   `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, and `FIREBASE_PROJECT_ID`
   (same value as the project id). These are public web config values,
   not secrets. Do not create or download any service-account key.

## 2. Turn on the sign-in methods

Firebase Console > **Build > Authentication > Get started > Sign-in method**:

1. **Email/Password**: enable it. Also enable **Email link (passwordless
   sign-in)** inside the same provider.
2. **Google**: enable it, pick the support email, save.
3. Phone sign-in stays **off** (Letter Share does not use phone OTP).

## 3. Authorised domains

Authentication > **Settings > Authorized domains**: add the production
domain (`lettershare.vercel.app` today, plus any custom domain later).
`localhost` is already there for local testing. Google sign-in and email
links refuse to run on a domain that is not listed here.

## 4. Email templates (old-letter design)

Authentication > **Templates**. For each template below, set the sender
name to `Letter Share`, paste the subject, and replace the message body
with the matching file in this folder. Keep `%LINK%`, `%EMAIL%` and
`%APP_NAME%` exactly as written; Firebase fills them in.

| Console template | Subject | Body file |
| --- | --- | --- |
| Email address verification | `আপনার ইমেইল যাচাই করুন · Verify your email · Letter Share` | `verify-email.html` (text: `verify-email.txt`) |
| Password reset | `পাসওয়ার্ড বদলান · Reset your password · Letter Share` | `reset-password.html` (text: `reset-password.txt`) |
| Email link sign-in | `এক চাপে সাইন ইন করুন · Sign in · Letter Share` | `email-link-signin.html` (text: `email-link-signin.txt`) |

Notes:

- The HTML files load the red stamp logo from
  `https://lettershare.vercel.app/logo-header-256h.png`. If the domain
  changes, update that one image URL in the three HTML files.
- If the console editor will not keep the HTML, paste the `.txt` version
  instead. The app still opens every letter on the custom old-letter
  page at `/auth/action`, so the experience stays in the same style.
- In each template, customise the **action URL** to
  `https://lettershare.vercel.app/auth/action` so verify, reset and
  email-link letters open Letter Share's own page instead of Firebase's
  default page. The app also sends this URL as the continue URL, so both
  paths land in the same place.

## 5. Neon migration (before deploying this build)

Apply once to the existing Neon database:

```sh
psql "$DATABASE_URL" -f db/migrations/001_firebase_auth.sql
```

This adds the `firebase_uid` column that maps a Firebase login to the
Neon user. Fresh databases already get it from `db/schema.sql`.

## 6. What happens for existing accounts

- A person who already has a Letter Share account with the same email
  signs in with Firebase (Google, email link, or a verified
  email/password). The app links that Firebase login to their existing
  Neon account. Letters and username stay untouched.
- A brand-new person claims a username after the first verified login.
- Until the Firebase env values are set, the sign-in and register pages
  show a setup message and a clearly labelled temporary email login.
