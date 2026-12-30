"use client";
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useLang } from "@/lib/i18n";
import { api, btn, btnGhost, card, chip, wrap, C, L, Loading, ErrorBox, Empty, SignInPrompt, PageHead, pickArray, fmtDate, useMe, AnyRec } from "@/components/screens/ui";

export default function AdminPage() {
  const { lang } = useLang();
  const { me, state, error: meError, reload } = useMe();
  const [reports, setReports] = useState<AnyRec[]>([]);
  const [filter, setFilter] = useState<"open" | "resolved" | "all">("open");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<string>("");

  const load = useCallback(() => {
    if (state !== "in") return;
    setLoading(true); setError("");
    api("/api/admin/reports").then((d) => setReports(pickArray(d, ["reports", "items"])))
      .catch((e: any) => setError(e.message)).finally(() => setLoading(false));
  }, [state]);
  useEffect(load, [load]);

  async function resolve(r: AnyRec, action: string) {
    setBusy(String(r.id) + action); setNotice(""); setError("");
    try {
      await api("/api/admin/reports", { method: "PATCH", body: JSON.stringify(action === "remove"
        ? { id: r.id, action: "hide-letter", status: "resolved" }
        : { id: r.id, status: action === "dismiss" ? "dismissed" : "resolved" }) });
      setReports(reports.map((x) => x.id === r.id ? { ...x, status: action === "resolve" ? "resolved" : x.status, resolved: action === "resolve" } : x));
      setNotice(action === "resolve" ? L(lang, "রিপোর্ট সমাধান করা হয়েছে।", "Report resolved.") : L(lang, "ব্যবস্থা নেওয়া হয়েছে।", "Action taken."));
      load();
    } catch (e: any) { setError(e.message); } finally { setBusy(""); }
  }

  const shown = reports.filter((r) => filter === "all" ? true : filter === "resolved" ? (r.resolved || r.status === "resolved" || r.status === "dismissed") : !(r.resolved || r.status === "resolved" || r.status === "dismissed"));
  const isAdmin = me?.role === "admin" || me?.isAdmin;

  return (
    <>
      <main style={{ ...wrap, maxWidth: 920 }}>
        <PageHead title={L(lang, "অ্যাডমিন: রিপোর্ট", "Admin: reports")} subText={L(lang, "রিপোর্ট করা চিঠি পর্যালোচনা করুন।", "Review reported letters.")} />
        {state === "loading" && <Loading />}
        {state === "out" && <SignInPrompt next="/admin" />}
        {state === "error" && <ErrorBox message={meError} onRetry={reload} />}
        {state === "in" && (
          <>
            {me && !isAdmin && !error && (
              <p style={{ color: C.muted, lineHeight: 1.7 }}>{L(lang, "আপনার অ্যাকাউন্টে অ্যাডমিন ভূমিকা দেখা যাচ্ছে না। সার্ভার অনুমতি না দিলে রিপোর্ট দেখা যাবে না।", "Your account does not show an admin role. Reports will only load if the server allows it.")}</p>
            )}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
              {(["open", "resolved", "all"] as const).map((f) => (
                <button key={f} type="button" style={chip(filter === f)} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                  {f === "open" ? L(lang, "খোলা", "Open") : f === "resolved" ? L(lang, "সমাধান হয়েছে", "Resolved") : L(lang, "সব", "All")}
                </button>
              ))}
              <button type="button" style={btnGhost} onClick={load}>{L(lang, "রিফ্রেশ", "Refresh")}</button>
            </div>
            {notice && <p role="status" style={{ color: C.secondary, fontWeight: 600 }}>{notice}</p>}
            {error && <ErrorBox message={error} onRetry={load} />}
            {loading ? <Loading /> : shown.length === 0 && !error ? (
              <Empty title={L(lang, "কোনো রিপোর্ট নেই", "No reports")} body={L(lang, "এই অবস্থায় কোনো রিপোর্ট নেই।", "There are no reports in this state.")} />
            ) : shown.map((r) => (
              <article key={String(r.id)} style={{ ...card, marginBottom: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                  <strong>{r.letter?.subject || r.letterSubject || r.subject || L(lang, "রিপোর্ট করা চিঠি", "Reported letter")}</strong>
                  <span style={{ color: C.muted, fontSize: 13 }}>{fmtDate(r.createdAt, lang)} · {r.status || (r.resolved ? "resolved" : "open")}</span>
                </div>
                {r.reason && <p style={{ lineHeight: 1.7, margin: "8px 0 0" }}><strong>{L(lang, "কারণ", "Reason")}:</strong> {r.reason}</p>}
                {(r.letter?.body || r.letterBody || r.body || r.excerpt) && <p style={{ color: C.muted, lineHeight: 1.7, margin: "8px 0 0" }}>{String(r.letter?.body || r.letterBody || r.body || r.excerpt).slice(0, 400)}</p>}
                <p style={{ color: C.muted, fontSize: 14, margin: "8px 0 0" }}>
                  {r.reporterName || r.reporterUsername ? `${L(lang, "রিপোর্ট করেছেন", "Reported by")} ${r.reporterName || "@" + r.reporterUsername}` : ""}
                </p>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
                  {(r.letterId || r.letter?.id) && <Link style={btnGhost} href={`/letters/${r.letterId || r.letter.id}`}>{L(lang, "চিঠি দেখুন", "View letter")}</Link>}
                  {!(r.resolved || r.status === "resolved" || r.status === "dismissed") && (
                    <>
                      <button type="button" style={btn} disabled={busy === String(r.id) + "resolve"} onClick={() => resolve(r, "resolve")}>{L(lang, "সমাধান করুন", "Resolve")}</button>
                      <button type="button" style={btnGhost} disabled={busy === String(r.id) + "remove"} onClick={() => resolve(r, "remove")}>{L(lang, "চিঠি সরান", "Remove letter")}</button>
                      <button type="button" style={btnGhost} disabled={busy === String(r.id) + "dismiss"} onClick={() => resolve(r, "dismiss")}>{L(lang, "খারিজ করুন", "Dismiss")}</button>
                    </>
                  )}
                </div>
              </article>
            ))}
          </>
        )}
      </main>
    </>
  );
}
