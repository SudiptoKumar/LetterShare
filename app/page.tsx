"use client";
import Link from "next/link";
import { Mailbox, PenLine, ShieldCheck } from "lucide-react";
import { AlpanaDivider } from "@/components/AlpanaDivider";
import { Envelope } from "@/components/Envelope";
import { LetterPaper } from "@/components/LetterPaper";
import { Postmark } from "@/components/Postcard";
import { useLang } from "@/lib/i18n";
import { THEMES } from "@/lib/themes";

export default function HomePage() {
  const { lang, t } = useLang();
  return (
    <>
      <section className="container hero" aria-labelledby="hero-title">
        <p className="eyebrow">{t("home.eyebrow")}</p>
        <h1 id="hero-title" className="hero-title">{t("home.headline")}</h1>
        <p className="hero-support">{t("home.support")}</p>
        <div className="hero-postcard">
          <span className="hero-postmark"><Postmark size={88} /></span>
          <Envelope lang={lang} />
        </div>
        <div className="hero-ctas">
          <Link href="/compose" className="btn btn-primary">
            <PenLine size={19} aria-hidden="true" />{t("home.ctaWrite")}
          </Link>
          <Link href="/mailbox" className="btn btn-parchment">
            <Mailbox size={19} aria-hidden="true" />{t("home.ctaMailbox")}
          </Link>
        </div>
      </section>

      <div className="container" aria-hidden="true"><AlpanaDivider /></div>

      <section className="container section-tight" aria-labelledby="templates-title">
        <h2 id="templates-title" className="center">{t("home.templatesTitle")}</h2>
        <div className="theme-strip">
          {THEMES.slice(0, 8).map((theme) => (
            <Link key={theme.id} href={`/compose?theme=${theme.id}`}
              aria-label={`${lang === "bn" ? theme.nameBn : theme.nameEn} · ${t("home.ctaWrite")}`}
              style={{ color: "inherit", display: "block" }}>
              <LetterPaper theme={theme} lang={lang} compact
                subject={lang === "bn" ? theme.nameBn : theme.nameEn}
                body={t("home.templateSample")} />
            </Link>
          ))}
        </div>
        <p className="center">
          <Link href="/compose" className="btn btn-outline btn-sm">{t("home.ctaWrite")}</Link>
        </p>
      </section>

      <section className="container section-tight" aria-labelledby="privacy-title">
        <div className="card stack stack-3 center" style={{ padding: 28, alignItems: "center" }}>
          <ShieldCheck size={26} aria-hidden="true" />
          <h2 id="privacy-title">{t("home.privacyTitle")}</h2>
          <p className="muted" style={{ maxWidth: "56ch" }}>{t("home.privacyBody")}</p>
          <Link href="/privacy" className="btn btn-outline btn-sm">{t("nav.privacy")}</Link>
        </div>
      </section>
    </>
  );
}
