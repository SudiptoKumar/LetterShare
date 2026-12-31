"use client";
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useLang } from "@/lib/i18n";
import { api, btn, btnGhost, card, input, wrap, C, L, Loading, ErrorBox, Empty, PageHead, pickArray, useMe, AnyRec } from "@/components/screens/ui";
import { AvatarDisplay } from "@/components/PresetAvatar";
import { UserCheck, UserPlus } from "lucide-react";

export default function PeoplePage() {
  const { lang } = useLang();
  const { me } = useMe();
  const [q, setQ] = useState("");
  const [people, setPeople] = useState<AnyRec[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [followBusy, setFollowBusy] = useState("");
  const [notice, setNotice] = useState("");

  const search = useCallback((query: string) => {
    setLoading(true); setError("");
    api(`/api/people?q=${encodeURIComponent(query)}`).then((d) => setPeople(pickArray(d, ["people", "users", "results"])))
      .catch((e: any) => setError(e.message)).finally(() => setLoading(false));
  }, []);
  useEffect(() => { search(""); }, [search]);
  useEffect(() => { const id = setTimeout(() => search(q.trim()), 350); return () => clearTimeout(id); }, [q, search]);

  const isSelf = (person: AnyRec) => Boolean(me && (
    (me.username && person.username && String(me.username).toLowerCase() === String(person.username).toLowerCase())
    || (me.id && (person.id === me.id || person.userId === me.id))
  ));

  async function toggleFollow(person: AnyRec) {
    const username = String(person.username || "");
    if (!username || followBusy || isSelf(person)) return;
    setFollowBusy(username); setNotice("");
    try {
      const d = await api("/api/people", { method: "POST", body: JSON.stringify({ username, desired: !person.following }) });
      setPeople((list) => list.map((x) => x.username === username
        ? { ...x, following: !!d.following, followers: d.followers ?? x.followers } : x));
    } catch (e: any) {
      setNotice(e?.status === 401
        ? L(lang, "অনুসরণ করতে সাইন ইন করুন।", "Sign in to follow people.")
        : e.message);
    } finally { setFollowBusy(""); }
  }

  return (
    <>
      <main style={{ ...wrap, maxWidth: 820 }}>
        <PageHead title={L(lang, "মানুষ খুঁজুন", "Find people")} subText={L(lang, "ব্যবহারকারীর নাম দিয়ে খুঁজে চিঠি পাঠান।", "Search by username and send a letter.")} />
        <input style={{ ...input, marginBottom: 18 }} type="search" value={q} onChange={(e) => setQ(e.target.value)}
          placeholder={L(lang, "নাম বা ব্যবহারকারীর নাম…", "Name or username…")} aria-label={L(lang, "মানুষ খুঁজুন", "Find people")} />
        {error && <ErrorBox message={error} onRetry={() => search(q.trim())} />}
        {notice && <p role="status" style={{ fontWeight: 600 }}>{notice}</p>}
        {loading ? <Loading /> : people.length === 0 ? (
          <Empty title={L(lang, "কাউকে পাওয়া যায়নি", "No one found")} body={q ? `@${q} ${L(lang, "নামে কেউ নেই। বানান দেখে আবার চেষ্টা করুন।", "does not match anyone. Check the spelling and try again.")}` : L(lang, "খোঁজ শুরু করতে নাম লিখুন।", "Type a name to start searching.")} />
        ) : people.map((p) => (
          <div key={String(p.username || p.id)} className={isSelf(p) ? "people-card people-own-card" : "people-card"} data-own={isSelf(p) ? "true" : "false"} style={{ ...card, marginBottom: 12 }}>
            <div className="people-card-head">
              <AvatarDisplay avatarUrl={p.avatarUrl} avatarId={p.avatarId} name={p.displayName || p.username} size={52} />
              <div style={{ flex: "1 1 auto", minWidth: 0 }}>
                <div className="author-line1">
                  <strong className="people-name" style={{ fontSize: 17 }}>{p.displayName || p.name || p.username}</strong>
                  <span className="author-username" style={{ color: C.muted }}>@{p.username}</span>
                  {isSelf(p) && <span className="people-you-badge" style={{ color: C.primary, fontWeight: 700, fontSize: 14 }}>{L(lang, "আপনি", "You")}</span>}
                </div>
                {(p.bio || typeof p.followers === "number") && <div className="people-bio" title={p.bio || undefined} style={{ color: C.muted, fontSize: 14, marginTop: 2 }}>{[p.bio, typeof p.followers === "number" ? `${p.followers} ${L(lang, "অনুসারী", "followers")}` : ""].filter(Boolean).join(" · ")}</div>}
              </div>
              {!isSelf(p) && (
                <button type="button" className="people-follow-icon" aria-pressed={!!p.following}
                  aria-label={p.following ? L(lang, `@${p.username}-কে অনুসরণ করছেন`, `Following @${p.username}`) : L(lang, `@${p.username}-কে অনুসরণ করুন`, `Follow @${p.username}`)}
                  title={p.following ? L(lang, "অনুসরণ করছেন", "Following") : L(lang, "অনুসরণ", "Follow")}
                  disabled={followBusy === p.username} onClick={() => toggleFollow(p)}>
                  {p.following ? <UserCheck size={20} aria-hidden="true" /> : <UserPlus size={20} aria-hidden="true" />}
                </button>
              )}
            </div>
            <div className="people-card-actions">
              {isSelf(p) ? (
                <Link className="people-card-action people-profile-action" style={btn} href={`/me/${p.username}`}>{L(lang, "প্রোফাইল", "Profile")}</Link>
              ) : (
                <>
                  <Link className="people-card-action people-profile-action" style={btnGhost} href={`/me/${p.username}`}>{L(lang, "প্রোফাইল", "Profile")}</Link>
                  <Link className="people-card-action people-write-action" style={btn} href={`/compose?to=${encodeURIComponent(p.username)}`}>{L(lang, "চিঠি লিখুন", "Write")}</Link>
                </>
              )}
            </div>
          </div>
        ))}
      </main>
    </>
  );
}
