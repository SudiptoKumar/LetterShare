"use client";
import Link from "next/link";
import { Mailbox } from "lucide-react";
import { Envelope } from "@/components/Envelope";
import { LetterPaper } from "@/components/LetterPaper";
import { Postmark } from "@/components/Postcard";
import { useLang } from "@/lib/i18n";
import { THEMES } from "@/lib/themes";
import { FeatherIcon } from "@/components/FeatherIcon";
import Image from "next/image";
import { StampSheet } from "@/components/StampSheet";

export default function HomePage() {
  const { lang, t } = useLang();
  return (
    <>
      <section className="container hero" aria-labelledby="hero-title">
        <Image className="heritage-alpona-one" src="/alpona-1.svg" alt="" width={360} height={360} aria-hidden="true" />
        <p className="eyebrow">{t("home.eyebrow")}</p>
        <h1 id="hero-title" className="hero-title">{t("home.headline")}</h1>
        <p className="hero-support">{t("home.support")}</p>
        <div className="hero-postcard">
          <span className="hero-postmark"><Postmark size={88} /></span>
          <Envelope lang={lang} recipientName={lang === "bn" ? "তোমার জন্য" : "For you"} subject={lang === "bn" ? "প্রিয় তুমি," : "Dear you,"} body={lang === "bn" ? "কিছু অনুভূতি মুখে বলা যায় না।\nতাই আজ এই চিঠি।" : "Some feelings are never said aloud.\nSo today, this letter."} />
        </div>
        <div className="hero-ctas">
          <Link href="/compose" className="btn btn-primary">
            <FeatherIcon size={38} />{t("home.ctaWrite")}
          </Link>
          <Link href="/mailbox" className="btn btn-parchment">
            <Mailbox size={19} aria-hidden="true" />{t("home.ctaMailbox")}
          </Link>
        </div>
      </section>

      <div className="heritage-border heritage-border-one" aria-hidden="true" />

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
      </section>

      <div className="heritage-border heritage-border-six" aria-hidden="true" />

      <StampSheet />
    </>
  );
}
