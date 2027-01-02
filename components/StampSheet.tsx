"use client";
import Image from "next/image";
import Link from "next/link";
import { useLang } from "@/lib/i18n";

/**
 * Animated stamp sheet for the homepage: four moving rows of real single
 * stamps, alternating directions (rows 1 and 3 left, rows 2 and 4 right).
 * Extracted from the redesign-hybrid preview at Karn's order (2027-01-02);
 * the rest of that redesign was rejected and deleted. Curated legacy stamps
 * only, so the homepage never imports the 1.1 MB stamp catalogue.
 */
const SHEET_STAMPS: { image: string; nameBn: string; yearBn: string }[] = [
  { image: "/stamps/01.webp", nameBn: "স্বাধীনতার পতাকা", yearBn: "১৯৭১" },
  { image: "/stamps/51.webp", nameBn: "ভাষা আন্দোলনের শহীদ", yearBn: "১৯৭২" },
  { image: "/stamps/53.webp", nameBn: "নকশিকাঁথা", yearBn: "১৯৭৩" },
  { image: "/stamps/57.webp", nameBn: "বাংলার বাঘ", yearBn: "১৯৭৩" },
  { image: "/stamps/58.webp", nameBn: "ইলিশ মাছ", yearBn: "১৯৭৩" },
  { image: "/stamps/59.webp", nameBn: "বাঁশবন ও শাপলা", yearBn: "১৯৭৩" },
  { image: "/stamps/62.webp", nameBn: "ষাট গম্বুজ মসজিদ", yearBn: "১৯৭৩" },
  { image: "/stamps/66.webp", nameBn: "এশীয় হাতি", yearBn: "১৯৭৭" },
  { image: "/stamps/67.webp", nameBn: "শাপলা", yearBn: "১৯৭৮" },
  { image: "/stamps/69.webp", nameBn: "কৃষ্ণচূড়া", yearBn: "১৯৭৮" },
  { image: "/stamps/71.webp", nameBn: "দোতারা", yearBn: "১৯৮১" },
  { image: "/stamps/72.webp", nameBn: "দোয়েল পাখি", yearBn: "১৯৮৩" },
  { image: "/stamps/73.webp", nameBn: "সাদা গলা মাছরাঙা", yearBn: "১৯৮৩" },
  { image: "/stamps/78.webp", nameBn: "জাল ফেলা, সফিউদ্দিন আহমেদ", yearBn: "১৯৮৬" },
  { image: "/stamps/79.webp", nameBn: "সুখের প্রত্যাবর্তন, কামরুল হাসান", yearBn: "১৯৮৬" },
  { image: "/stamps/80.webp", nameBn: "মই দেওয়া, জয়নুল আবেদিন", yearBn: "১৯৮৬" },
  { image: "/stamps/81.webp", nameBn: "রিকশা", yearBn: "১৯৮৭" },
  { image: "/stamps/82.webp", nameBn: "প্যাডেল স্টিমার", yearBn: "১৯৮৭" },
  { image: "/stamps/84.webp", nameBn: "ষাট গম্বুজ মসজিদ, বাগেরহাট", yearBn: "১৯৮৮" },
  { image: "/stamps/85.webp", nameBn: "পাহাড়পুর বিহার", yearBn: "১৯৮৮" },
  { image: "/stamps/86.webp", nameBn: "কান্তনগর মন্দির", yearBn: "১৯৮৮" },
  { image: "/stamps/87.webp", nameBn: "লালবাগ কেল্লা", yearBn: "১৯৮৮" },
  { image: "/stamps/88.webp", nameBn: "আম", yearBn: "১৯৯০" },
  { image: "/stamps/90.webp", nameBn: "কাঁঠাল", yearBn: "১৯৯০" },
  { image: "/stamps/91.webp", nameBn: "ময়ূর প্রজাপতি", yearBn: "১৯৯০" },
  { image: "/stamps/93.webp", nameBn: "ঘড়িয়াল", yearBn: "১৯৯০" },
  { image: "/stamps/94.webp", nameBn: "তারা মসজিদ", yearBn: "১৯৯২" },
  { image: "/stamps/95.webp", nameBn: "শঙ্খ ও ঝিনুক", yearBn: "১৯৯৪" },
  { image: "/stamps/97.webp", nameBn: "শিমুল ফুল", yearBn: "১৯৯৫" },
  { image: "/stamps/99.webp", nameBn: "মৌমাছি", yearBn: "২০০০" },
  { image: "/stamps/100.webp", nameBn: "কোঁচ বক", yearBn: "২০০০" },
  { image: "/stamps/02.webp", nameBn: "বাংলাদেশকে সমর্থন করুন", yearBn: "১৯৭১" },
  { image: "/stamps/05.webp", nameBn: "স্বাধীন সরকারের ঘোষণা", yearBn: "১৯৭১" },
  { image: "/stamps/06.webp", nameBn: "বাংলাদেশের মানচিত্র", yearBn: "১৯৭১" },
  { image: "/stamps/52.webp", nameBn: "বিজয় দিবসের ঘুঘু", yearBn: "১৯৭২" },
  { image: "/stamps/56.webp", nameBn: "জবা ফুল", yearBn: "১৯৭৩" },
  { image: "/stamps/60.webp", nameBn: "চা বাগানে চা তোলা", yearBn: "১৯৭৩" },
  { image: "/stamps/41.webp", nameBn: "রবীন্দ্রনাথ ঠাকুর", yearBn: "১৯৫২" },
  { image: "/stamps/32.webp", nameBn: "আগ্রার তাজমহল", yearBn: "১৯৪৯" },
  { image: "/stamps/23.webp", nameBn: "অমৃতসরের স্বর্ণমন্দির", yearBn: "১৯৩৫" },
];

const ROWS = Array.from({ length: 4 }, (_, row) =>
  SHEET_STAMPS.filter((_, index) => index % 4 === row),
);

export function StampSheet() {
  const { t } = useLang();
  return (
    <section className="container section-tight stamp-sheet-section" aria-labelledby="stamp-sheet-title">
      <h2 id="stamp-sheet-title" className="center">{t("home.stampsTitle")}</h2>
      <p className="center stamp-sheet-support">{t("home.stampsBody")}</p>
      <div className="stamp-marquee" aria-label={t("home.stampsTitle")}>
        {ROWS.map((row, rowIndex) => (
          <div
            className={`stamp-marquee-row stamp-marquee-row-${rowIndex % 2 ? "reverse" : "forward"}`}
            key={rowIndex}
          >
            <div className="stamp-marquee-track">
              {[...row, ...row].map((stamp, index) => {
                const duplicate = index >= row.length;
                return (
                  <Link
                    key={`${stamp.image}-${rowIndex}-${index}`}
                    href="/stamps"
                    className="stamp-marquee-item"
                    aria-label={`${stamp.nameBn} · ${stamp.yearBn}`}
                    title={`${stamp.nameBn} · ${stamp.yearBn}`}
                    aria-hidden={duplicate || undefined}
                    tabIndex={duplicate ? -1 : undefined}
                  >
                    <Image src={stamp.image} alt="" width={54} height={68} loading="lazy" />
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <p className="center stamp-sheet-more">
        <Link href="/stamps" className="btn btn-parchment">{t("home.stampsAll")}</Link>
      </p>
    </section>
  );
}
