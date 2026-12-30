"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { STAMPS, type StampDef } from "@/lib/stamps";
import { useLang } from "@/lib/i18n";
import { C, L, btn, card, chip, input, wrap, PageHead } from "@/components/screens/ui";

export default function StampsPage() {
  const { lang } = useLang();
  const [q, setQ] = useState("");
  const [theme, setTheme] = useState("all");
  const [year, setYear] = useState("all");
  const years = useMemo(() => Array.from(new Set(STAMPS.map((s) => s.year))).sort((a, b) => a - b), []);
  const [detail, setDetail] = useState<StampDef | null>(null);
  const themes = useMemo(() => ["all", ...Array.from(new Set(STAMPS.map((s) => s.theme)))], []);
  const list = STAMPS.filter((s) =>
    (theme === "all" || s.theme === theme) && (year === "all" || s.year === Number(year)) &&
    (!q.trim() || `${s.nameBn} ${s.nameEn} ${s.year} ${s.theme}`.toLowerCase().includes(q.trim().toLowerCase())));
  return (
    <main style={wrap}>
      <PageHead title={L(lang, "পুরোনো ডাকটিকিটের সংগ্রহ", "Old stamp collection")}
        subText={L(lang, "১০০টি আসল পুরোনো ডাকটিকিট, স্বাধীনতার পরের বাংলাদেশের ৫০টি সহ। চিঠিতে লাগানো সম্পূর্ণ ফ্রি, না বাছলে এলোমেলো একটি আসবে।", "100 real old stamps, including 50 Bangladesh stamps after independence. Free on every letter; pick none and a random one arrives.")} />
      <input style={input} value={q} onChange={(e) => setQ(e.target.value)}
        placeholder={L(lang, "খুঁজুন: নাম, সাল…", "Search: name, year…")} aria-label={L(lang, "ডাকটিকিট খুঁজুন", "Search stamps")} />
      <select style={{ ...input, marginTop: 10, width: "auto", minHeight: 42 }} value={year} onChange={(e) => setYear(e.target.value)}
        aria-label={L(lang, "সাল বাছুন", "Filter by year")}>
        <option value="all">{L(lang, "সব সাল", "All years")}</option>
        {years.map((y) => <option key={y} value={y}>{y}</option>)}
      </select>
      <p style={{ color: C.muted, fontSize: 13, margin: "8px 0 0" }}>{list.length} / {STAMPS.length}</p>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "12px 0" }}>
        {themes.map((t) => (
          <button key={t} type="button" style={{ ...chip(theme === t), minHeight: 38 }} aria-pressed={theme === t} onClick={() => setTheme(t)}>
            {t === "all" ? L(lang, "সব", "All") : t}
          </button>
        ))}
      </div>
      {detail && (
        <section style={{ ...card, display: "flex", gap: 18, flexWrap: "wrap", alignItems: "center", marginBottom: 18 }} aria-live="polite">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={detail.image} alt={lang === "bn" ? detail.nameBn : detail.nameEn}
            style={{ width: 170, maxHeight: 210, objectFit: "contain", background: "#FFFCF2", padding: 8, border: "2px dashed #C9B183", borderRadius: 6 }} />
          <div style={{ flex: "1 1 220px" }}>
            <h2 style={{ margin: "0 0 6px", fontSize: 24 }}>{lang === "bn" ? detail.nameBn : detail.nameEn}</h2>
            <p style={{ color: C.muted, lineHeight: 1.7, margin: 0 }}>
              {detail.nameEn} · {detail.year} · {detail.theme}<br />
              <span style={{ background: C.secondary, color: "#fff", borderRadius: 999, padding: "2px 10px", fontSize: 12, fontWeight: 700 }}>
                {L(lang, "সম্পূর্ণ ফ্রি", "Free")}
              </span>
            </p>
            <p style={{ marginTop: 14 }}><Link style={btn} href="/compose">{L(lang, "এই ডাকটিকিটে চিঠি লিখুন", "Write with this stamp")}</Link></p>
          </div>
        </section>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(104px,1fr))", gap: 12 }}>
        {list.map((s) => (
          <button key={s.id} type="button" onClick={() => setDetail(s)} aria-pressed={detail?.id === s.id}
            style={{ ...card, padding: 10, cursor: "pointer", textAlign: "center", minHeight: 44, border: detail?.id === s.id ? `2.5px solid ${C.primary}` : undefined }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.image} alt={lang === "bn" ? s.nameBn : s.nameEn} loading="lazy"
              style={{ width: "100%", height: 92, objectFit: "contain", display: "block" }} />
            <span style={{ display: "block", fontWeight: 600, fontSize: 13, lineHeight: 1.4, marginTop: 6 }}>
              {lang === "bn" ? s.nameBn : s.nameEn}
            </span>
            <span style={{ display: "block", color: C.muted, fontSize: 12 }}>{s.year} · {s.theme}</span>
          </button>
        ))}
      </div>
      {list.length === 0 && <p style={{ color: C.muted }}>{L(lang, "কোনো ডাকটিকিট মিলল না।", "No stamp matches.")}</p>}
    </main>
  );
}
