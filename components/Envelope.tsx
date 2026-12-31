"use client";

import { useState } from "react";
import { useLang, type Lang } from "@/lib/i18n";
import { WaxSeal } from "./WaxSeal";
import { Stamp } from "./Stamp";
import { NakshiCornerDoodle, ShaplaDoodle } from "./BengaliDoodles";

type EnvelopeProps = {
  lang?: Lang;
  /** Letter heading shown when opened. Defaults to the sample greeting. */
  subject?: string;
  /** Letter body shown when opened. Defaults to the sample Bangla letter. */
  body?: string;
  /** Name written on the envelope front. */
  recipientName?: string;
  defaultOpen?: boolean;
  onToggle?: (open: boolean) => void;
  /** Hide the hint line under the envelope. */
  hideHint?: boolean;
};

/**
 * Interactive parchment envelope: tap, click, Enter or Space opens the
 * flap and slides the letter out; activate again to close. Animation is
 * disabled under prefers-reduced-motion (see globals.css).
 */
export function Envelope({
  lang: langProp,
  subject,
  body,
  recipientName,
  defaultOpen = false,
  onToggle,
  hideHint = false,
}: EnvelopeProps) {
  const { lang: contextLang, t } = useLang();
  const lang = langProp ?? contextLang;
  const [open, setOpen] = useState(defaultOpen);

  const heading = subject ?? (lang === "bn" ? "প্রিয় তুমি," : "Dear you,");
  const text =
    body ??
    (lang === "bn"
      ? "কিছু অনুভূতি কখনো মুখে বলা হয় না।\nতাই আজ এই চিঠি।"
      : "Some feelings are never said out loud.\nSo today, this letter.");

  function toggle() {
    setOpen((prev) => {
      onToggle?.(!prev);
      return !prev;
    });
  }

  return (
    <div className="envelope-wrap">
      <button
        type="button"
        className="envelope"
        data-open={open}
        aria-expanded={open}
        aria-label={`${open ? t("common.closeLetter") : t("common.openLetter")}. ${heading}`}
        onClick={toggle}
      >
        <span className="envelope-body" aria-hidden="true" />

        <span className="envelope-letter" aria-hidden={!open}>
          <span className="envelope-letter-inner" style={{ display: "block" }}>
            <span
              className={lang === "bn" ? "font-hand-bn" : "font-hand-en"}
              lang={lang}
              style={{ display: "block", fontSize: "clamp(19px, 4.4vw, 25px)", color: "#A5232C" }}
            >
              {heading}
            </span>
            <span
              className={lang === "bn" ? "font-hand-bn" : "font-hand-en"}
              lang={lang}
              style={{
                display: "block",
                marginTop: 8,
                fontSize: "clamp(18px, 4vw, 23px)",
                whiteSpace: "pre-wrap",
              }}
            >
              {text}
            </span>
            <span className="envelope-letter-doodle envelope-letter-doodle-l" aria-hidden="true"><NakshiCornerDoodle size={36} /></span>
            <span className="envelope-letter-doodle envelope-letter-doodle-r" aria-hidden="true"><ShaplaDoodle size={36} /></span>
          </span>
        </span>

        {/* Envelope front folds */}
        <svg
          className="envelope-front"
          viewBox="0 0 560 350"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M0 350 L235 175 L0 40 Z" fill="#E2CFA8" opacity="0.85" />
          <path d="M560 350 L325 175 L560 40 Z" fill="#E2CFA8" opacity="0.85" />
          <path d="M0 350 L280 185 L560 350 Z" fill="#EBD9B4" />
          <path
            d="M0 350 L235 175 M560 350 L325 175 M0 350 L280 185 L560 350"
            fill="none"
            stroke="#C9B183"
            strokeWidth="1.6"
          />
        </svg>

        {/* Triangular flap */}
        <svg
          className="envelope-flap"
          viewBox="0 0 560 182"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M2 2 L558 2 L280 180 Z" fill="#DFC69C" stroke="#C9B183" strokeWidth="1.6" />
          <path d="M60 10 L280 150 L500 10" fill="none" stroke="#A5232C" strokeWidth="1.2" opacity="0.35" />
        </svg>

        <span className="envelope-stamp" aria-hidden="true">
          <Stamp size={52} />
        </span>

        <span className="envelope-seal" aria-hidden="true">
          <WaxSeal size={76} />
        </span>

        {recipientName ? (
          <span className={`envelope-address ${lang === "bn" ? "font-hand-bn" : "font-hand-en"}`}>
            {recipientName}
          </span>
        ) : null}
      </button>

      {!hideHint ? (
        <p className="envelope-hint" aria-live="polite">
          {open ? t("home.envelopeCloseHint") : t("home.envelopeHint")}
        </p>
      ) : null}
    </div>
  );
}

export default Envelope;
