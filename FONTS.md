# Fonts

Letter Share loads fonts with `next/font/google` in `app/layout.tsx`.
Next.js downloads and self-hosts the font files at build time, so the
running site serves them from its own origin. No font request goes to
Google from a visitor's browser.

| Role | Family | Weights | CSS variable |
| --- | --- | --- | --- |
| Bengali headings | Noto Serif Bengali | 500, 600, 700 | `--font-noto-serif-bengali` |
| Bengali UI / body | Hind Siliguri | 400, 500, 600, 700 | `--font-hind-siliguri` |
| English headings | Playfair Display | 500, 600, 700 | `--font-playfair` |
| English UI / body | Inter | 400, 500, 600, 700 | `--font-inter` |
| Bangla handwriting | Galada | 400 | `--font-galada` |
| English handwriting | Caveat | 500, 600, 700 | `--font-caveat` |
| Notebook handwriting | Kalam | 300, 400, 700 | `--font-kalam` |

Handwriting classes in `app/globals.css`: `.font-hand-bn` (Galada),
`.font-hand-en` (Caveat), `.font-hand-kalam` (Kalam). All use
line-height 1.65 and fall back to Hind Siliguri / system cursive stacks
so Bangla text never clips if a font fails to load.

## Licences

All seven families are distributed under the SIL Open Font License 1.1
(OFL), which permits use, embedding and redistribution with the licence
notice kept. Verify against the upstream repositories before a public
release, and keep this file with the project:

- Noto Serif Bengali — Google Noto Fonts, OFL 1.1.
- Hind Siliguri — Indian Type Foundry, OFL 1.1.
- Playfair Display — Claus Eggers Sorensen, OFL 1.1.
- Inter — Rasmus Andersson, OFL 1.1.
- Galada — Indian Type Foundry, OFL 1.1.
- Caveat — Impallari Type, OFL 1.1.
- Kalam — Indian Type Foundry, OFL 1.1.

Reserved font names under OFL must not be used for modified versions.
Letter Share does not modify these fonts.
