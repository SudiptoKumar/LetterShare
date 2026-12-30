"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  STAMP_CATEGORIES, STAMP_COUNT, STAMP_THEMES, STAMP_TYPES, STAMP_YEARS,
  filterStamps, getStamp,
} from "@/lib/stamps";
import { C, L, chip, input, label } from "@/components/screens/ui";

const PAGE = 48;
const selectStyle = { ...input, width: "auto", minHeight: 40, flex: "1 1 120px", fontSize: 13 } as const;

/** Real stamp image with perforated white edge. */
export function StampImage({ stampId, size = 72, lang = "bn" }: { stampId?: string | null; size?: number; lang?: string }) {
  const stamp = getStamp(stampId);
  if (!stamp) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={stamp.image} alt={lang === "bn" ? stamp.nameBn : stamp.nameEn} width={size} height={size}
      style={{ width: size, height: "auto", maxHeight: size * 1.25, objectFit: "contain", background: "#FFFCF2", padding: 3, border: "1.5px dashed #C9B183", borderRadius: 3, transform: "rotate(2deg)", display: "block" }} loading="lazy" decoding="async" />
  );
}

export function StampPicker({ value, onChange, lang }: { value: string; onChange: (v: string) => void; lang: string }) {
  const [q, setQ] = useState("");
  const [theme, setTheme] = useState("all");
  const [year, setYear] = useState("all");
  const [category, setCategory] = useState("all");
  const [type, setType] = useState("all");
  const [shown, setShown] = useState(PAGE);
  const list = useMemo(() => filterStamps(q, year, theme, category, type),
    [q, year, theme, category, type]);
  const visible = list.slice(0, shown);
  const selected = getStamp(value);
  const reset = () => setShown(PAGE);
  return (
    <div>
      <p style={{ ...label, marginTop: 20 }}>
        {L(lang, "ডাকটিকিট", "Stamp")}{" "}
        <span style={{ background: C.secondary, color: "#fff", borderRadius: 999, padding: "2px 9px", fontSize: 12, fontWeight: 700 }}>
          {L(lang, "সম্পূর্ণ ফ্রি", "Free")}
        </span>{" "}
        <Link href="/stamps" style={{ color: C.primary, fontWeight: 700, fontSize: 13 }}>
          {L(lang, `${STAMP_COUNT}টির সংগ্রহ দেখুন`, `See all ${STAMP_COUNT}`)}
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
      <input style={{ ...input, marginTop: 10 }} value={q} onChange={(e) => { setQ(e.target.value); reset(); }}
        placeholder={L(lang, "ডাকটিকিট খুঁজুন: নাম, সাল, বিষয়…", "Search stamps: name, year, theme…")} aria-label={L(lang, "ডাকটিকিট খুঁজুন", "Search stamps")} />
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
        <select style={selectStyle} value={year} onChange={(e) => { setYear(e.target.value); reset(); }}
          aria-label={L(lang, "সাল বাছুন", "Filter by year")}>
          <option value="all">{L(lang, "সব সাল", "All years")}</option>
          {STAMP_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select style={selectStyle} value={category} onChange={(e) => { setCategory(e.target.value); reset(); }}
          aria-label={L(lang, "শ্রেণি বাছুন", "Filter by category")}>
          <option value="all">{L(lang, "সব শ্রেণি", "All categories")}</option>
          {STAMP_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select style={selectStyle} value={type} onChange={(e) => { setType(e.target.value); reset(); }}
          aria-label={L(lang, "ধরন বাছুন", "Filter by type")}>
          <option value="all">{L(lang, "সব ধরন", "All types")}</option>
          {STAMP_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select style={selectStyle} value={theme} onChange={(e) => { setTheme(e.target.value); reset(); }}
          aria-label={L(lang, "বিষয় বাছুন", "Filter by theme")}>
          <option value="all">{L(lang, "সব বিষয়", "All themes")}</option>
          {STAMP_THEMES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>
      <p style={{ color: C.muted, fontSize: 12, margin: "8px 0 0" }} aria-live="polite">
        {visible.length} / {list.length}
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(76px,1fr))", gap: 8, marginTop: 8, maxHeight: 330, overflowY: "auto", padding: 2 }}>
        {visible.map((s) => (
          <button key={s.id} type="button" aria-pressed={value === s.id} onClick={() => onChange(s.id)}
            title={`${s.nameEn} · ${s.year}`}
            style={{ border: value === s.id ? `2.5px solid ${C.primary}` : `1px solid ${C.border}`, background: "#FFFCF2", borderRadius: 8, padding: 6, cursor: "pointer", minHeight: 44 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.image} alt={lang === "bn" ? s.nameBn : s.nameEn} loading="lazy" decoding="async"
              style={{ width: "100%", height: 64, objectFit: "contain", display: "block" }} />
            <span style={{ display: "block", fontSize: 11, color: C.muted, marginTop: 4, lineHeight: 1.35 }}>
              {lang === "bn" ? s.nameBn : s.nameEn}<br />{s.year}
            </span>
          </button>
        ))}
        {list.length === 0 && <p style={{ color: C.muted }}>{L(lang, "কোনো ডাকটিকিট মিলল না।", "No stamp matches.")}</p>}
      </div>
      {shown < list.length && (
        <p style={{ textAlign: "center", marginTop: 8 }}>
          <button type="button" style={chip(false)} onClick={() => setShown((n) => n + PAGE)}>
            {L(lang, "আরও দেখুন", "Show more")} ({list.length - shown})
          </button>
        </p>
      )}
    </div>
  );
}
