<div align="center">

<img src="public/logo-primary-cream-1024.png" alt="Letter Share logo" width="160" />

# Letter Share

### হৃদয়ের ডাকঘর

**Some words deserve a letter.**

কিছু কথা চিঠিতেই সুন্দর। A private Bengali letter, held inside a modern mobile app. Claim your username, share your link, and receive anonymous letters in a mailbox that feels like an old Bengali postcard. Publish letters to a public feed when you want the world to read.

**Started in 2024 · Revived and rebuilt in December 2026.** Letter Share is the author's oldest project, first built two years before this revival.

[![Live](https://img.shields.io/badge/Live-lettershare.vercel.app-A63A2E?style=for-the-badge)](https://lettershare.vercel.app)
[![Next.js](https://img.shields.io/badge/Next.js-16-221A12?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-335C67?style=for-the-badge&logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-335C67?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Neon](https://img.shields.io/badge/Neon-Postgres-4C6B4F?style=for-the-badge&logo=postgresql&logoColor=white)](https://neon.tech)
[![Firebase Auth](https://img.shields.io/badge/Firebase-Auth-D99A2B?style=for-the-badge&logo=firebase&logoColor=white)](https://firebase.google.com/docs/auth)

**[Open Letter Share](https://lettershare.vercel.app)** · **[Letter Feed](https://lettershare.vercel.app/feed)** · **[Stamp Collection](https://lettershare.vercel.app/stamps)** · **[Write a Letter](https://lettershare.vercel.app/compose)**

</div>

## Screenshots

<p align="center">
  <img src="docs/screenshots/phone-home.png" alt="Letter Share home on phone" width="260" />
  <img src="docs/screenshots/phone-feed.png" alt="Letter Share feed on phone" width="260" />
  <img src="docs/screenshots/phone-stamps.png" alt="Letter Share stamp collection on phone" width="260" />
</p>

<p align="center">
  <img src="docs/screenshots/desktop-home.png" alt="Letter Share home on desktop" width="720" />
</p>

## What is Letter Share?

Letter Share is a Bengali heritage letter platform with two halves that share one paper, ink, stamp, and wax seal design system.

- **Private mailbox:** claim a username, share your direct link anywhere (`/username` opens the writing page), and anyone can write to you anonymously without an account. Your public identity and public letters live at `/me/username`.
- **Public letter feed:** publish open letters, react, comment, reply, follow writers, and save the letters you love.
- **Old Bengali soul:** Alpana line work, nakshi stitch, jamdani weave, terracotta, postmarks, inland letter paper, and a red stamp logo. Beautiful, never clutter.

## History

- **2024:** Letter Share started. It is the author's oldest project.
- **December 2026:** revived and rebuilt as a Bengali heritage letter platform, with Firebase login, Neon data, a social letter feed, 1,695 single stamp designs, and 40 preset avatars. December 2026 is the revival date, not the start date.

## Features

- **Username mailbox link** with live availability check, reserved names, pause switch, copy, QR card, and story card sharing.
- **Anonymous or visible sending:** the sender chooses, and the receiver chooses again when replying.
- **Writing replay:** watch a letter being typed, with scrubber, pause, and 0.5x, 1x, 2x, 4x speeds. Sender can turn it off per letter.
- **17 letter papers:** Classic Chithi, Inland Letter, Alpana, Shapla, Monsoon, Midnight, Love Letter, Ruled Notebook, Torn Vintage, Nakshi Kantha, Soft Cream, Yellow Note, Eid, Birthday, Thank You, Sorry, and Congratulations.
- **1,695 free single stamps:** no souvenir sheets, mini sheets, se-tenant blocks, first day covers, full panes, multi-stamp images, or visually similar near-duplicates. Bangla names, labels, categories, types, themes and details; searchable by year, category, type and theme. Pick up to three single stamps in the composer, or get a random one. Browse the full collection at [/stamps](https://lettershare.vercel.app/stamps).
- **Bangla and English handwriting:** Galada for Bangla, Caveat and Kalam for English, with Noto Serif Bengali and Hind Siliguri for reading.
- **Hint credits, never money:** 2 free credits on a new account, earn more by watching a rewarded ad, spend 1 credit to reveal a coarse hint about an anonymous sender, including device type and possible device model when the sender consents. Only with the sender's clear consent.
- **Social feed:** All, Following, and Trending tabs, reactions with real counts, comments, comment replies, comment reactions, saves, follows, and search.
- **40 preset avatars:** icon only picker, plus optional photo upload. Profile name, bio, and username stay the same everywhere, including share cards.
- **Share everywhere:** WhatsApp, Facebook, Instagram, X, Telegram, Messenger, email, copy link, QR card, square card, and a 1080x1920 story card with a real preview first.
- **Bengali letter email:** verification, password reset, and sign-in link emails arrive as Alpana decorated letters, in Bangla or English.
- **Mobile first app feel:** bottom navigation with a raised wax seal Write button, stable pages with no layout jump, dark mode, and reduced motion support.

## How it works

1. **Claim your name.** Sign up, pick a username with live availability, and your mailbox link is ready.
2. **Share your link.** Post it to your story, bio, or group with a ready made card and QR code.
3. **Receive letters.** Anyone can write to you anonymously. Read, keep, reply, report, block, or share a letter to your story.
4. **Publish when you like.** Open letters go to the public feed, where readers react, comment, and follow you.

## Privacy and safety

- Anonymous means anonymous to the receiver. The service keeps only what safety needs, and never shows a sender's identity, email, exact location, or IP to a receiver.
- Hints are consent first. The composer shows a clear Bangla and English disclosure with a turn off switch before sending. A hint can only reveal device type, possible device model, coarse area, and network type, never identity.
- Report, block, pause your mailbox, and delete per person. Blocked senders cannot reach you again.
- Private letters never appear in public share previews. Share cards show only what you chose to share.
- Server side authorization on every action, hashed session tokens, rate limits, abuse filtering in Bangla and English, and plain text storage for letter bodies.
- No shop, no gifts, no payments. Hint credits are earned, never bought.

## Tech stack

- **Next.js 16** with React 19 and TypeScript, mobile first and installable as a PWA.
- **Neon Postgres** for all app data, with idempotent auto migrations on server start.
- **Firebase Auth** for login only: email and password, email link, and Google. Data stays in Neon.
- **Lucide** icons, one consistent set.
- **sharp** with Pango and HarfBuzz for correct Bangla shaping in share and Open Graph cards.
- **qrcode** for mailbox QR cards.
- Self hosted open fonts, so no font request leaves the site.

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Without `DATABASE_URL`, the app runs in clearly labelled local demo mode. For production, set the environment names below in your host. Names only here, never commit real values.

- `DATABASE_URL` - Neon Postgres connection string.
- `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID` - Firebase web config for login.
- `FIREBASE_PROJECT_ID` - server side token verification.
- `NEXT_PUBLIC_SITE_URL` - local development URL only; production links always use `https://lettershare.vercel.app`.
- `HINT_FREE_CREDITS`, `HINT_AD_CREDITS`, `HINT_ADS_ENABLED` - hint credit settings.
- `AD_REWARD_WEBHOOK_SECRET` - rewarded ad server verification, when a provider is wired.
- `LETTERSHARE_REQUIRE_DB`, `LETTERSHARE_CLIENT_KEY_SECRET`, `DATABASE_CA_CERT` - production storage and guest key safety.
- `SMTP_USER`, `SMTP_APP_PASSWORD`, `FIREBASE_SERVICE_ACCOUNT_JSON` - custom Bengali letter auth emails.

Checks:

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

## Project structure

- `app/` - pages and API routes: home, feed, mailbox, compose, profile, stamps, auth, admin.
- `components/` - envelope, letter paper, stamp, wax seal, Alpana divider, share sheet, comment thread, avatar picker.
- `lib/` - store, Neon access and auto migrations, auth, hints, stamps, avatars, themes, share cards, Open Graph rendering.
- `db/` - Neon schema and migrations. The server applies them automatically and idempotently.
- `public/` - logo kit, favicons, 40 avatars, 1,695 single stamps, email artwork.
- `assets/` - bundled Bangla fonts for share card rendering.
- `docs/` - database matrix, stamp sources, social feed notes, email templates, screenshots.
- `tests/` - persistence, privacy, username, avatar, stamp, share, and migration tests.

## Credits and data

- **Stamps:** 1,695 real single stamp designs in the app: legacy 100 (43 public domain Wikimedia Commons British India / Pakistan era, 7 Bangladesh 1971 supplied by the author, 50 Bangladesh 1972-2000) plus 1,595 Bangladesh 1971-2026 catalogue singles. Removed 275 multi-stamp items and 87 visually similar near-duplicates, keeping one best clear image per design. All visible stamp text is Bangla. Bangladesh stamp image license NOT VERIFIED under the 60-year government-work term. Full sources, dataset and missing list in [docs/stamps-sources.md](docs/stamps-sources.md).
- **Fonts:** Noto Serif Bengali, Hind Siliguri, Galada, Playfair Display, Inter, Caveat, and Kalam, all SIL Open Font License 1.1. Details in [FONTS.md](FONTS.md).
- **Logo and avatars:** red stamp logo kit and 40 SVG avatars supplied by the author, used exactly as supplied.
- **Design:** Bengali heritage system built for this project: Alpana geometry, paper, ink, wax, thread, and postmark, with restraint.

## Author

Built by **Sudipto Kumar (Karn)**.

- GitHub: [@SudiptoKumar](https://github.com/SudiptoKumar)
- Portfolio: [sudiptokumar.vercel.app](https://sudiptokumar.vercel.app)
- Live app: [lettershare.vercel.app](https://lettershare.vercel.app)

<div align="center">

দূরত্ব থাকুক, অনুভূতি নয়।

</div>
