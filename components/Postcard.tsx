/**
 * পুরোনো ডাকঘর (old post office) postal motifs.
 * Restraint rule: one motif per section, edges and corners only,
 * never behind letter text. Flat colour only, no gradients.
 */

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

/** Latin digits to Bengali numerals; other characters pass through. */
export function toBengaliNumerals(value: string | number): string {
  return String(value).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}

type PostmarkProps = { size?: number; className?: string; dateLabel?: string };

/** Original circular postmark: হৃদয়ের ডাকঘর ring, Bengali-numeral date. */
export function Postmark({ size = 92, className, dateLabel }: PostmarkProps) {
  const raw =
    dateLabel ??
    new Date().toLocaleDateString("bn-BD", { day: "numeric", month: "short", year: "numeric" });
  const date = toBengaliNumerals(raw);
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
      style={{ display: "block", transform: "rotate(-8deg)", opacity: 0.82 }}
    >
      <defs>
        <path id="postmark-ring" d="M50 50 m-36 0 a36 36 0 1 1 72 0 a36 36 0 1 1 -72 0" />
      </defs>
      <circle cx="50" cy="50" r="47" fill="none" stroke="#6B3A24" strokeWidth="1.6" />
      <circle cx="50" cy="50" r="27" fill="none" stroke="#6B3A24" strokeWidth="1.2" />
      <text fontSize="10.5" fontWeight="700" fill="#6B3A24" letterSpacing="1.5">
        <textPath href="#postmark-ring">হৃদয়ের ডাকঘর • LETTER SHARE •</textPath>
      </text>
      <text x="50" y="47" textAnchor="middle" fontSize="9" fontWeight="700" fill="#A5232C">
        {date}
      </text>
      <path d="M34 56 C42 52 58 60 66 56" fill="none" stroke="#6B3A24" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M36 62 C43 58 57 66 64 62" fill="none" stroke="#6B3A24" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}

/** Red registered-post label: রেজিস্টার্ড / REGISTERED. Decorative. */
export function RegisteredLabel({ lang = "bn" }: { lang?: string }) {
  return (
    <span className="registered-label" aria-hidden="true">
      <strong>{lang === "bn" ? "রেজিস্টার্ড" : "REGISTERED"}</strong>
      <small>{lang === "bn" ? "REGISTERED" : "রেজিস্টার্ড"}</small>
    </span>
  );
}

/**
 * Rubber date stamp: double-ruled rectangle, slight tilt, Bengali
 * numerals. Carries the date as real text for screen readers.
 */
export function RubberDateStamp({ dateLabel, lang = "bn" }: { dateLabel?: string; lang?: string }) {
  const raw =
    dateLabel ??
    new Date().toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  const date = lang === "bn" ? toBengaliNumerals(raw) : raw;
  return (
    <span
      className="rubber-stamp"
      role="img"
      aria-label={`${lang === "bn" ? "ডাকঘরের তারিখ" : "Post office date"}: ${date}`}
    >
      <small aria-hidden="true">{lang === "bn" ? "হৃদয়ের ডাকঘর" : "LETTER SHARE POST"}</small>
      <strong aria-hidden="true">{date}</strong>
    </span>
  );
}

/**
 * Jute thread divider: two twisted strands, used sparingly to tie a
 * section the way jute string ties a bundle of letters.
 */
export function JuteThreadDivider() {
  return (
    <svg
      className="jute-divider"
      width="100%"
      height="10"
      viewBox="0 0 320 10"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M0 3 Q10 0 20 3 T40 3 T60 3 T80 3 T100 3 T120 3 T140 3 T160 3 T180 3 T200 3 T220 3 T240 3 T260 3 T280 3 T300 3 T320 3" fill="none" stroke="#B08A4F" strokeWidth="1.6" />
      <path d="M0 7 Q10 10 20 7 T40 7 T60 7 T80 7 T100 7 T120 7 T140 7 T160 7 T180 7 T200 7 T220 7 T240 7 T260 7 T280 7 T300 7 T320 7" fill="none" stroke="#8A6A38" strokeWidth="1.6" opacity="0.75" />
    </svg>
  );
}

/**
 * Red ডাকবাক্স (post box) for the empty mailbox: pillar box with slot,
 * ডাকবাক্স plate and a Bengali-numeral collection time. Decorative;
 * the empty-state heading beside it carries the meaning.
 */
export function Dakbaksho({ size = 120 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size * 1.25}
      viewBox="0 0 120 150"
      aria-hidden="true"
      focusable="false"
      style={{ display: "block" }}
    >
      <path d="M22 34 C22 16 38 8 60 8 C82 8 98 16 98 34 L98 40 L22 40 Z" fill="#8C1D25" />
      <rect x="22" y="40" width="76" height="92" rx="4" fill="#A5232C" />
      <rect x="22" y="40" width="76" height="92" rx="4" fill="none" stroke="#7A161E" strokeWidth="2" />
      <rect x="36" y="52" width="48" height="7" rx="3.5" fill="#2B1416" />
      <rect x="33" y="47" width="54" height="4" rx="2" fill="#C9B183" />
      <rect x="34" y="70" width="52" height="30" rx="3" fill="#FFFCF2" stroke="#C9B183" strokeWidth="1.4" />
      <text x="60" y="84" textAnchor="middle" fontSize="13" fontWeight="700" fill="#A5232C">
        ডাকবাক্স
      </text>
      <text x="60" y="96" textAnchor="middle" fontSize="7.5" fontWeight="700" letterSpacing="1" fill="#6B3A24">
        LETTER SHARE
      </text>
      <text x="60" y="116" textAnchor="middle" fontSize="9" fontWeight="600" fill="#F5E9D4">
        সংগ্রহ: বিকেল ৫টা
      </text>
      <rect x="16" y="132" width="88" height="8" rx="2" fill="#6B3A24" />
      <rect x="26" y="140" width="68" height="6" rx="2" fill="#4A2418" />
    </svg>
  );
}

/** Postcard back footer: centre divider, address lines, stamp box. */
export function PostcardBack({ lang = "bn", showStamp = false }: { lang?: string; showStamp?: boolean }) {
  return (
    <div className="postcard-back" aria-hidden="true">
      <div className="postcard-back-lines">
        <span>{lang === "bn" ? "প্রাপক" : "To"}</span>
        <i />
        <i />
      </div>
      {showStamp ? (
        <>
          <div className="postcard-back-divider" />
          <div className="postcard-stamp-box">
            <span>শাপলা</span>
            <strong>১০</strong>
          </div>
        </>
      ) : null}
    </div>
  );
}

export default Postmark;
