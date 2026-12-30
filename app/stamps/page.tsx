"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  STAMP_CATEGORIES, STAMP_COUNT, STAMP_THEMES, STAMP_TYPES, STAMP_YEARS,
  bnDigits, filterStamps, type StampDef,
} from "@/lib/stamps";
import { C, btn, card, chip, input, wrap, PageHead } from "@/components/screens/ui";

const PAGE = 60;
const selectStyle = { ...input, width: "auto", minHeight: 42, flex: "1 1 140px" } as const;

export default function StampsPage() {
  const [q, setQ] = useState("");
  const [theme, setTheme] = useState("all");
  const [year, setYear] = useState("all");
  const [category, setCategory] = useState("all");
  const [type, setType] = useState("all");
  const [shown, setShown] = useState(PAGE);
  const [detail, setDetail] = useState<StampDef | null>(null);
  const list = useMemo(() => filterStamps(q, year, theme, category, type),
    [q, year, theme, category, type]);
  const visible = list.slice(0, shown);
  const reset = () => setShown(PAGE);
  return (
    <main style={wrap}>
      <PageHead title="একক ডাকটিকিটের সংগ্রহ"
        subText={`শুধু একক ডাকটিকিট, মোট ${bnDigits(STAMP_COUNT)}টি। সাল, শ্রেণি, ধরন আর বিষয় অনুযায়ী খুঁজুন। চিঠিতে লাগানো সম্পূর্ণ ফ্রি, না বাছলে এলোমেলো একটি আসবে।`} />
      <input style={input} value={q} onChange={(e) => { setQ(e.target.value); reset(); }}
        placeholder="খুঁজুন: নাম, সাল, বিষয়…" aria-label="ডাকটিকিট খুঁজুন" />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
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
      <p style={{ color: C.muted, fontSize: 13, margin: "10px 0 14px" }} aria-live="polite">
        {bnDigits(visible.length)} / {bnDigits(list.length)} · {bnDigits(STAMP_COUNT)} মোট
      </p>
      {detail && (
        <section style={{ ...card, display: "flex", gap: 18, flexWrap: "wrap", alignItems: "center", marginBottom: 18 }} aria-live="polite">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={detail.image} alt={detail.nameBn}
            style={{ width: 170, maxHeight: 210, objectFit: "contain", background: "#FFFCF2", padding: 8, border: "2px dashed #C9B183", borderRadius: 6 }} />
          <div style={{ flex: "1 1 220px" }}>
            <h2 style={{ margin: "0 0 6px", fontSize: 24 }}>{detail.nameBn}</h2>
            <p style={{ color: C.muted, lineHeight: 1.7, margin: 0 }}>
              সাল: {bnDigits(detail.year)} · বিষয়: {detail.theme}
              <br />শ্রেণি: {detail.categoryBn ?? "পুরোনো সংগ্রহ"} · ধরন: {detail.typeBn ?? "একক ডাকটিকিট"}
              {detail.faceValueBn ? <><br />মূল্য: {detail.faceValueBn}</> : null}
              {detail.issueBn ? <><br />প্রকাশনা: {detail.issueBn}</> : null}
              <br />
              <span style={{ background: C.secondary, color: "#fff", borderRadius: 999, padding: "2px 10px", fontSize: 12, fontWeight: 700 }}>
                সম্পূর্ণ ফ্রি
              </span>
              {detail.sourceUrl ? <>{" "}<a href={detail.sourceUrl} target="_blank" rel="noreferrer" style={{ color: C.primary, fontWeight: 700, fontSize: 13 }}>উৎস</a></> : null}
            </p>
            <p style={{ marginTop: 14 }}><Link style={btn} href="/compose">এই ডাকটিকিটে চিঠি লিখুন</Link></p>
          </div>
        </section>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(104px,1fr))", gap: 12 }}>
        {visible.map((s) => (
          <button key={s.id} type="button" onClick={() => setDetail(s)} aria-pressed={detail?.id === s.id}
            style={{ ...card, padding: 10, cursor: "pointer", textAlign: "center", minHeight: 44, border: detail?.id === s.id ? `2.5px solid ${C.primary}` : undefined }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.image} alt={s.nameBn} loading="lazy" decoding="async"
              style={{ width: "100%", height: 92, objectFit: "contain", display: "block" }} />
            <span style={{ display: "block", fontWeight: 600, fontSize: 13, lineHeight: 1.4, marginTop: 6 }}>
              {s.nameBn}
            </span>
            <span style={{ display: "block", color: C.muted, fontSize: 12 }}>{bnDigits(s.year)} · {s.theme}</span>
          </button>
        ))}
      </div>
      {list.length === 0 && <p style={{ color: C.muted }}>কোনো ডাকটিকিট মিলল না।</p>}
      {shown < list.length && (
        <p style={{ textAlign: "center", marginTop: 18 }}>
          <button type="button" style={chip(false)} onClick={() => setShown((n) => n + PAGE)}>
            আরও দেখুন ({bnDigits(list.length - shown)})
          </button>
        </p>
      )}
    </main>
  );
}
