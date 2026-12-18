<div align="center">

<img src=".github/assets/logo.svg" alt="LetterShare logo" width="112" height="112" />

# LetterShare

**Publish and read letters, follow authors, message in real time.**

A community for letters: publish, comment, react, save favourites, chat in real time and manage content with built-in moderation. Note: the previous public deployment is currently offline; run it locally below.

[![Live](https://img.shields.io/badge/Live-GitHub-111111?style=for-the-badge&logo=vercel&logoColor=white)](https://github.com/SudiptoKumar/LetterShare)
[![Next.js%20%2B%20Firebase](https://img.shields.io/badge/Next.js%20%2B%20Firebase-111111?style=for-the-badge)](#tech-stack)

**[Open LetterShare](https://github.com/SudiptoKumar/LetterShare)**

</div>

## Screenshots

<div align="center">

<img src=".github/assets/screenshot-desktop.png" alt="LetterShare desktop screenshot" width="820" />

| Phone |
| :---: |
| <img src=".github/assets/screenshot-phone.png" alt="LetterShare phone screenshot" width="300" /> |

</div>

The application now shows a configuration screen instead of a blank Next.js client exception when the public Firebase variables are missing or Firebase cannot initialize.

## Privacy and safety

- Accounts use Firebase Authentication; data lives in Cloud Firestore with security rules in `firestore.rules`.
- Private letters and direct messages are between the participating users.
- Reporting and moderation tools are built in for community safety.

## Tech stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js App Router |
| Auth | Firebase Authentication |
| Database | Cloud Firestore |
| Storage | Firebase Storage |
| Realtime | Firestore listeners for chat, presence and notifications |

## Author

**Sudipto Kumar (Karn)**

[Portfolio](https://sudiptokumar.vercel.app) · [GitHub](https://github.com/SudiptoKumar) · [LinkedIn](https://www.linkedin.com/in/sudipto-kumar) · [Support](https://buymeacoffee.com/sudiptokumar)
