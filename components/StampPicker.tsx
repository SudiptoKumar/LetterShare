"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { STAMPS, getStamp } from "@/lib/stamps";
import { C, L, chip, input, label } from "@/components/screens/ui";

/** Real old stamp image with perforated white edge. */
export function StampImage({ stampId, size = 72, lang = "bn" }: { stampId?: string | null; size?: number; lang?: string }) {
  const stamp = getStamp(stampId);
  if (!stamp) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={stamp.image} alt={lang === "bn" ? stamp.nameBn : stamp.nameEn} width={size} height={size}
      style={{ width: size, height: "auto", maxHeight: size * 1.25, objectFit: "contain", background: "#FFFCF2", padding: 3, border: "1.5px dashed #C9B183", borderRadius: 3, transform: "rotate(2deg)", display: "block" }} loading="lazy" />
  );
}

export function StampPicker({ value, onChange, lang }: { value: string; onChange: (v: string) => void; lang: string }) {
  const [q, setQ] = useState("");
  const [theme, setTheme] = useState("all");
  const [year, setYear] = useState("all");
  const years = useMemo(() => Array.from(new Set(STAMPS.map((s) => s.year))).sort((a, b) => a - b), []);
  const themes = useMemo(() => ["all", ...Array.from(new Set(STAMPS.map((s) => s.theme)))], []);
  const list = STAMPS.filter((s) =>
    (theme === "all" || s.theme === theme) && (year === "all" || s.year === Number(year)) &&
    (!q.trim() || `${s.nameBn} ${s.nameEn} ${s.year} ${s.theme}`.toLowerCase().includes(q.trim().toLowerCase())));
  const selected = getStamp(value);
  return (
    <div>
      <p style={{ ...label, marginTop: 20 }}>
        {L(lang, "পুরোনো ডাকটিকিট", "Old stamp")}{" "}
        <span style={{ background: C.secondary, color: "#fff", borderRadius: 999, padding: "2px 9px", fontSize: 12, fontWeight: 700 }}>
          {L(lang, "সম্পূর্ণ ফ্রি", "Free")}
        </span>{" "}
        <Link href="/stamps" style={{ color: C.primary, fontWeight: 700, fontSize: 13 }}>
          {L(lang, "১০০টির সংগ্রহ দেখুন", "See all 100")}
        </Link>
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" style={chip(value === "random")} aria-pressed={value === "random"} onClick={() => onChange("random")}>
          {L(lang, "এলোমেলো ডাকটিকিট (ডিফল্ট)", "Random stamp (default)")}
        </button>
        {selected && (
          <span style={{ display: "inline-flex", gap: 8, alignItems: "center", color: C.muted, fontSize: 14 }}>
            <StampImage stampId={selected.id} size={40} lang={lang} />
            {lang === "bn" ? selected.nameBn : selected.nameEn} · {selected.year}
          </span>
        )}
      </div>
      <input style={{ ...input, marginTop: 10 }} value={q} onChange={(e) => setQ(e.target.value)}
        placeholder={L(lang, "ডাকটিকিট খুঁজুন: নাম, সাল…", "Search stamps: name, year…")} aria-label={L(lang, "ডাকটিকিট খুঁজুন", "Search stamps")} />
      <select style={{ ...input, marginTop: 8, width: "auto", minHeight: 40 }} value={year} onChange={(e) => setYear(e.target.value)}
        aria-label={L(lang, "সাল বাছুন", "Filter by year")}>
        <option value="all">{L(lang, "সব সাল", "All years")}</option>
        {years.map((y) => <option key={y} value={y}>{y}</option>)}
      </select>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
        {themes.map((t) => (
          <button key={t} type="button" style={{ ...chip(theme === t), minHeight: 36, padding: "4px 12px", fontSize: 13 }}
            aria-pressed={theme === t} onClick={() => setTheme(t)}>
            {t === "all" ? L(lang, "সব", "All") : t}
          </button>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(76px,1fr))", gap: 8, marginTop: 10, maxHeight: 330, overflowY: "auto", padding: 2 }}>
        {list.map((s) => (
          <button key={s.id} type="button" aria-pressed={value === s.id} onClick={() => onChange(s.id)}
            title={`${s.nameEn} · ${s.year}`}
            style={{ border: value === s.id ? `2.5px solid ${C.primary}` : `1px solid ${C.border}`, background: "#FFFCF2", borderRadius: 8, padding: 6, cursor: "pointer", minHeight: 44 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.image} alt={lang === "bn" ? s.nameBn : s.nameEn} loading="lazy"
              style={{ width: "100%", height: 64, objectFit: "contain", display: "block" }} />
            <span style={{ display: "block", fontSize: 11, color: C.muted, marginTop: 4, lineHeight: 1.35 }}>
              {lang === "bn" ? s.nameBn : s.nameEn}<br />{s.year}
            </span>
          </button>
        ))}
        {list.length === 0 && <p style={{ color: C.muted }}>{L(lang, "কোনো ডাকটিকিট মিলল না।", "No stamp matches.")}</p>}
      </div>
    </div>
  );
}
