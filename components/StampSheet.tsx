"use client";
import Image from "next/image";
import Link from "next/link";
import { useLang } from "@/lib/i18n";

/**
 * Animated stamp sheet for the homepage: four moving rows of real single
 * stamps, alternating directions (rows 1 and 3 left, rows 2 and 4 right).
 * Extracted from the redesign-hybrid preview at Karn's order (2027-01-02);
 * the rest of that redesign was rejected and deleted. Curated long vertical-format legacy stamps only, so the homepage never imports the 1.1 MB stamp catalogue.
 */
const SHEET_STAMPS: { image: string; nameBn: string; yearBn: string }[] = [
  { image: "/stamps/05.webp", nameBn: "স্বাধীন সরকারের ঘোষণা", yearBn: "১৯৭১" },
  { image: "/stamps/51.webp", nameBn: "ভাষা আন্দোলনের শহীদ", yearBn: "১৯৭২" },
  { image: "/stamps/52.webp", nameBn: "বিজয় দিবসের ঘুঘু", yearBn: "১৯৭২" },
  { image: "/stamps/53.webp", nameBn: "নকশিকাঁথা", yearBn: "১৯৭৩" },
  { image: "/stamps/90.webp", nameBn: "কাঁঠাল", yearBn: "১৯৯০" },
  { image: "/stamps/95.webp", nameBn: "শঙ্খ ও ঝিনুক", yearBn: "১৯৯৪" },
  { image: "/stamps/01.webp", nameBn: "স্বাধীনতার পতাকা", yearBn: "১৯৭১" },
  { image: "/stamps/56.webp", nameBn: "জবা ফুল", yearBn: "১৯৭৩" },
  { image: "/stamps/57.webp", nameBn: "বাংলার বাঘ", yearBn: "১৯৭৩" },
  { image: "/stamps/73.webp", nameBn: "সাদা গলা মাছরাঙা", yearBn: "১৯৮৩" },
  { image: "/stamps/02.webp", nameBn: "বাংলাদেশকে সমর্থন করুন", yearBn: "১৯৭১" },
  { image: "/stamps/60.webp", nameBn: "চা বাগানে চা তোলা", yearBn: "১৯৭৩" },
  { image: "/stamps/61.webp", nameBn: "বাঁশের হস্তশিল্প", yearBn: "১৯৭৩" },
  { image: "/stamps/88.webp", nameBn: "আম", yearBn: "১৯৯০" },
  { image: "/stamps/98.webp", nameBn: "ঝুমকো লতা", yearBn: "১৯৯৫" },
  { image: "/stamps/06.webp", nameBn: "বাংলাদেশের মানচিত্র", yearBn: "১৯৭১" },
  { image: "/stamps/54.webp", nameBn: "পাটের খেত", yearBn: "১৯৭৩" },
  { image: "/stamps/55.webp", nameBn: "কাঁঠাল গাছ", yearBn: "১৯৭৩" },
  { image: "/stamps/63.webp", nameBn: "গর্জনরত বাঘ", yearBn: "১৯৭৪" },
  { image: "/stamps/74.webp", nameBn: "কাঠঠোকরা", yearBn: "১৯৮৩" },
  { image: "/stamps/07.webp", nameBn: "১৯৭০-এর নির্বাচন, ৯৮ শতাংশ", yearBn: "১৯৭১" },
  { image: "/stamps/59.webp", nameBn: "বাঁশবন ও শাপলা", yearBn: "১৯৭৩" },
  { image: "/stamps/64.webp", nameBn: "বাঘের ছানা", yearBn: "১৯৭৪" },
  { image: "/stamps/100.webp", nameBn: "কোঁচ বক", yearBn: "২০০০" },
  { image: "/stamps/26.webp", nameBn: "সাঁচি স্তূপ", yearBn: "১৯৪৯" },
  { image: "/stamps/03.webp", nameBn: "ঢাকা বিশ্ববিদ্যালয়ে হত্যাকাণ্ড", yearBn: "১৯৭১" },
  { image: "/stamps/65.webp", nameBn: "ঝরনায় বাঘ", yearBn: "১৯৭৪" },
  { image: "/stamps/41.webp", nameBn: "রবীন্দ্রনাথ ঠাকুর", yearBn: "১৯৫২" },
  { image: "/stamps/27.webp", nameBn: "চিতোরগড়ের বিজয়স্তম্ভ", yearBn: "১৯৪৯" },
  { image: "/stamps/30.webp", nameBn: "ভুবনেশ্বর", yearBn: "১৯৪৯" },
  { image: "/stamps/31.webp", nameBn: "বোধগয়ার মন্দির", yearBn: "১৯৪৯" },
  { image: "/stamps/33.webp", nameBn: "দিল্লির কুতুব মিনার", yearBn: "১৯৪৯" },
  { image: "/stamps/36.webp", nameBn: "কবির", yearBn: "১৯৫২" },
  { image: "/stamps/37.webp", nameBn: "তুলসীদাস", yearBn: "১৯৫২" },
  { image: "/stamps/38.webp", nameBn: "মীরা", yearBn: "১৯৫২" },
  { image: "/stamps/39.webp", nameBn: "সূরদাস", yearBn: "১৯৫২" },
  { image: "/stamps/40.webp", nameBn: "গালিব", yearBn: "১৯৫২" },
  { image: "/stamps/43.webp", nameBn: "সাদিকগড়ের মসজিদ", yearBn: "১৯৪৮" },
  { image: "/stamps/47.webp", nameBn: "১৮৪৮ ও ১৯৪৮-এর সৈনিক", yearBn: "১৯৪৮" },
  { image: "/stamps/04.webp", nameBn: "সাড়ে সাত কোটি মানুষের দেশ", yearBn: "১৯৭১" },
];

const ROWS = Array.from({ length: 4 }, (_, row) =>
  SHEET_STAMPS.filter((_, index) => index % 4 === row),
);

export function StampSheet() {
  const { t } = useLang();
  return (
    <section className="container section-tight stamp-sheet-section" aria-labelledby="stamp-sheet-title">
      <Image className="heritage-alpona-five" src="/alpona-5.svg" alt="" width={104} height={104} aria-hidden="true" />
      <h2 id="stamp-sheet-title" className="center">{t("home.stampsTitle")}</h2>
      <p className="center stamp-sheet-support" style={{ margin: "8px auto 0", maxWidth: 520, color: "var(--muted)", fontFamily: "var(--font-galada)", fontSize: 18, lineHeight: 1.6 }}>{t("home.stampsBody")}</p>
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
                    <Image src={stamp.image} alt="" width={54} height={76} loading="lazy" />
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
