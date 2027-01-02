"use client";
import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Envelope from "@/components/Envelope";
import LetterPaper from "@/components/LetterPaper";
import ShareSheet from "@/components/ShareSheet";
import { useLang } from "@/lib/i18n";
import { api, btn, btnGhost, card, narrow, C, L, Loading, ErrorBox, Empty, pickObj, senderLabel, fmtDate, AnyRec, themeFromApi } from "@/components/screens/ui";
import { canonicalOrigin } from "@/lib/site";

export default function SharePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const { lang } = useLang();
  const [letter, setLetter] = useState<AnyRec | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [opened, setOpened] = useState(false);
  const [plain, setPlain] = useState(false);

  const load = useCallback(() => {
    setLoading(true); setError("");
    api(`/api/share/${encodeURIComponent(token)}`).then((d) => setLetter(pickObj(d, ["letter"])))
      .catch((e: any) => setError(e.status === 404 ? L(lang, "এই শেয়ার লিংকটি পাওয়া যায়নি বা মেয়াদ শেষ।", "This share link was not found or has expired.") : e.message))
      .finally(() => setLoading(false));
  }, [token, lang]);
  useEffect(load, [load]);

  const origin = typeof window !== "undefined" ? canonicalOrigin(window.location.origin) : "";
  const anonymous = letter?.anonymous || letter?.isAnonymous || letter?.identity === "anonymous";

  return (
    <>
      <main style={narrow}>
        {loading && <Loading />}
        {error && <ErrorBox message={error} onRetry={load} />}
        {!loading && !letter && !error && <Empty title={L(lang, "চিঠিটি পাওয়া যায়নি", "Letter not found")} />}
        {letter && (
          <>
            <p style={{ textAlign: "center", color: C.primary, fontWeight: 700, letterSpacing: 1, margin: "12px 0 4px" }}>হৃদয়ের ডাকঘর</p>
            <h1 style={{ textAlign: "center", fontSize: 28, margin: "0 0 6px" }}>{L(lang, "আপনার জন্য একটি চিঠি", "A letter for you")}</h1>
            <p style={{ textAlign: "center", color: C.muted, margin: "0 0 24px" }}>
              {anonymous ? L(lang, "বেনামী প্রেরকের কাছ থেকে", "From an anonymous sender") : `${L(lang, "প্রেরক", "From")} ${senderLabel(letter, lang)}`}
              {letter.createdAt ? ` · ${fmtDate(letter.createdAt, lang)}` : ""}
            </p>

            {!opened && !plain && (
              <div style={{ textAlign: "center" }}>
                <Envelope lang={lang} subject={letter.subject || undefined} body={letter.body || undefined} onToggle={(open: boolean) => { if (open) setOpened(true); }} />                <button type="button" style={{ ...btn, minWidth: 200 }} onClick={() => setOpened(true)} aria-expanded={opened}>
                  {L(lang, "চিঠি খুলুন", "Open the letter")}
                </button>
                <p style={{ marginTop: 14 }}>
                  <button type="button" style={btnGhost} onClick={() => { setPlain(true); setOpened(true); }}>
                    {L(lang, "সরাসরি লেখা হিসেবে পড়ুন", "Read as plain text")}
                  </button>
                </p>
              </div>
            )}

            {opened && !plain && (
              <>
                <LetterPaper theme={themeFromApi(letter.theme) as any} subject={letter.subject || letter.title || ""} salutation={letter.salutation} body={letter.body || ""} signOff={letter.signOff} stampId={letter.stampId}
                  senderName={anonymous ? L(lang, "বেনামী", "Anonymous") : senderLabel(letter, lang)} lang={lang} />
                <p style={{ marginTop: 14 }}>
                  <button type="button" style={btnGhost} onClick={() => setPlain(true)}>{L(lang, "সরাসরি লেখা হিসেবে পড়ুন", "Read as plain text")}</button>
                </p>
              </>
            )}

            {plain && (
              <article style={{ ...card, lineHeight: 1.85 }} aria-label={L(lang, "চিঠির লেখা", "Letter text")}>
                {(letter.subject || letter.title) && <h2 style={{ marginTop: 0 }}>{letter.subject || letter.title}</h2>}
                {letter.salutation && <p style={{ whiteSpace: "pre-wrap", fontWeight: 700 }}>{letter.salutation}</p>}
                {String(letter.body || "").split(/\n{2,}/).map((p, i) => <p key={i} style={{ whiteSpace: "pre-wrap" }}>{p}</p>)}
                {letter.signOff ? <p style={{ whiteSpace: "pre-wrap", fontWeight: 700 }}>{letter.signOff}</p> : <p style={{ color: C.muted }}>— {anonymous ? L(lang, "বেনামী", "Anonymous") : senderLabel(letter, lang)}</p>}
                <button type="button" style={btnGhost} onClick={() => setPlain(false)}>{L(lang, "কাগজে দেখুন", "View on paper")}</button>
              </article>
            )}

            <div style={{ marginTop: 22 }}>
              <ShareSheet title={letter.subject || L(lang, "একটি চিঠি", "A letter")} text={L(lang, "Letter Share-এ একটি চিঠি", "A letter on Letter Share")}
                url={`${origin}/share/${token}`} lang={lang} cardText={[letter.salutation, letter.body, letter.signOff].filter(Boolean).join("\n\n").slice(0, 240)} theme={themeFromApi(letter.theme) as any} />
            </div>
            <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap", marginTop: 24 }}>
              <Link style={btn} href="/compose">{L(lang, "নিজে চিঠি লিখুন", "Write your own letter")}</Link>
              <Link style={btnGhost} href="/register">{L(lang, "ডাকবাক্স খুলুন", "Get a mailbox")}</Link>
            </div>
          </>
        )}
      </main>
    </>
  );
}
