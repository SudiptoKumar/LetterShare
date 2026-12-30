"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  STAMP_CATEGORIES, STAMP_COUNT, STAMP_THEMES, STAMP_TYPES, STAMP_YEARS,
  bnDigits, filterStamps, getStamp,
} from "@/lib/stamps";
import { C, chip, input, label } from "@/components/screens/ui";

const PAGE = 48;
const selectStyle = { ...input, width: "auto", minHeight: 40, flex: "1 1 120px", fontSize: 13 } as const;

/** Real stamp image with perforated white edge. */
export function StampImage({ stampId, size = 72 }: { stampId?: string | null; size?: number; lang?: string }) {
  const stamp = getStamp(stampId);
  if (!stamp) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={stamp.image} alt={stamp.nameBn} width={size} height={size}
      style={{ width: size, height: "auto", maxHeight: size * 1.25, objectFit: "contain", background: "#FFFCF2", padding: 3, border: "1.5px dashed #C9B183", borderRadius: 3, transform: "rotate(2deg)", display: "block" }} loading="lazy" decoding="async" />
  );
}

export function StampPicker({ value, onChange }: { value: string; onChange: (v: string) => void; lang: string }) {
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
        ডাকটিকিট{" "}
        <span style={{ background: C.secondary, color: "#fff", borderRadius: 999, padding: "2px 9px", fontSize: 12, fontWeight: 700 }}>
          সম্পূর্ণ ফ্রি
        </span>{" "}
        <Link href="/stamps" style={{ color: C.primary, fontWeight: 700, fontSize: 13 }}>
          {bnDigits(STAMP_COUNT)}টি একক ডাকটিকিটের সংগ্রহ দেখুন
        </Link>
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" style={chip(value === "random")} aria-pressed={value === "random"} onClick={() => onChange("random")}>
          এলোমেলো একক ডাকটিকিট (ডিফল্ট)
        </button>
        {selected && (
          <span style={{ display: "inline-flex", gap: 8, alignItems: "center", color: C.muted, fontSize: 14 }}>
            <StampImage stampId={selected.id} size={40} />
            {selected.nameBn} · {bnDigits(selected.year)}
          </span>
        )}
      </div>
      <input style={{ ...input, marginTop: 10 }} value={q} onChange={(e) => { setQ(e.target.value); reset(); }}
        placeholder="ডাকটিকিট খুঁজুন: নাম, সাল, বিষয়…" aria-label="ডাকটিকিট খুঁজুন" />
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
        <select style={selectStyle} value={year} onChange={(e) => { setYear(e.target.value); reset(); }}
          aria-label="সাল বাছুন">
          <option value="all">সব সাল</option>
          {STAMP_YEARS.map((y) => <option key={y} value={y}>{bnDigits(y)}</option>)}
        </select>
        <select style={selectStyle} value={category} onChange={(e) => { setCategory(e.target.value); reset(); }}
          aria-label="শ্রেণি বাছুন">
          <option value="all">সব শ্রেণি</option>
          {STAMP_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select style={selectStyle} value={type} onChange={(e) => { setType(e.target.value); reset(); }}
          aria-label="ধরন বাছুন">
          <option value="all">সব ধরন</option>
          {STAMP_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select style={selectStyle} value={theme} onChange={(e) => { setTheme(e.target.value); reset(); }}
          aria-label="বিষয় বাছুন">
          <option value="all">সব বিষয়</option>
          {STAMP_THEMES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>
      <p style={{ color: C.muted, fontSize: 12, margin: "8px 0 0" }} aria-live="polite">
        {bnDigits(visible.length)} / {bnDigits(list.length)}
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(76px,1fr))", gap: 8, marginTop: 8, maxHeight: 330, overflowY: "auto", padding: 2 }}>
        {visible.map((s) => (
          <button key={s.id} type="button" aria-pressed={value === s.id} onClick={() => onChange(s.id)}
            title={`${s.nameBn} · ${bnDigits(s.year)}`}
            style={{ border: value === s.id ? `2.5px solid ${C.primary}` : `1px solid ${C.border}`, background: "#FFFCF2", borderRadius: 8, padding: 6, cursor: "pointer", minHeight: 44 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.image} alt={s.nameBn} loading="lazy" decoding="async"
              style={{ width: "100%", height: 64, objectFit: "contain", display: "block" }} />
            <span style={{ display: "block", fontSize: 11, color: C.muted, marginTop: 4, lineHeight: 1.35 }}>
              {s.nameBn}<br />{bnDigits(s.year)}
            </span>
          </button>
        ))}
        {list.length === 0 && <p style={{ color: C.muted }}>কোনো ডাকটিকিট মিলল না।</p>}
      </div>
      {shown < list.length && (
        <p style={{ textAlign: "center", marginTop: 8 }}>
          <button type="button" style={chip(false)} onClick={() => setShown((n) => n + PAGE)}>
            আরও দেখুন ({bnDigits(list.length - shown)})
          </button>
        </p>
      )}
    </div>
  );
}
