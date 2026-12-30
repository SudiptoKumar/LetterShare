"use client";
import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ShareSheet from "@/components/ShareSheet";
import { AvatarDisplay } from "@/components/PresetAvatar";
import { useLang } from "@/lib/i18n";
import { api, btn, btnGhost, card, narrow, C, L, Loading, ErrorBox, Empty, pickArray, pickObj, LetterRow, AnyRec, serif } from "@/components/screens/ui";
import { canonicalOrigin } from "@/lib/site";

const RESERVED = ["admin","api","app","help","support","lettershare","letter-share","mailbox","inbox","sent","drafts","write","compose","people","messages","notifications","settings","login","signin","register","share","letter","letters","feed","profile","public","about","privacy","terms","safety"];

export default function PublicMailboxPage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = use(params);
  const { lang } = useLang(); const router = useRouter();
  const [profile, setProfile] = useState<AnyRec | null>(null);
  const [publicLetters, setPublicLetters] = useState<AnyRec[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const reserved = RESERVED.includes(username.toLowerCase());

  useEffect(() => {
    if (reserved) { setLoading(false); setNotFound(true); return; }
    api(`/api/people?username=${encodeURIComponent(username)}`).then((d) => {
      if (d?.redirectTo && d.redirectTo !== username.toLowerCase()) { router.replace(`/${d.redirectTo}`); return; }
      const exact = pickObj(d, ["profile", "user", "person"]);
      if (!exact || (!exact.username && !exact.displayName)) { setNotFound(true); return; }
      setProfile(exact);
      setPublicLetters(pickArray(d, ["letters", "publicLetters"]));
    }).catch((e: any) => { if (e.status === 404) setNotFound(true); else setError(e.message); })
      .finally(() => setLoading(false));
  }, [username, reserved, router]);

  const origin = typeof window !== "undefined" ? canonicalOrigin(window.location.origin) : "";
  const paused = profile?.paused || profile?.mailboxPaused;
  return (
    <>
      <main style={narrow}>
        {loading && <Loading />}
        {error && <ErrorBox message={error} />}
        {!loading && notFound && (
          <Empty title={reserved ? L(lang, "এই নামটি সংরক্ষিত", "This name is reserved") : L(lang, "এই ডাকবাক্স পাওয়া যায়নি", "Mailbox not found")}
            body={reserved ? L(lang, "এটি Letter Share-এর নিজের পাতার নাম, কারো ডাকবাক্স নয়।", "This is one of Letter Share's own page names, not a person's mailbox.") : `@${username} ${L(lang, "নামে কেউ নেই, অথবা নামটি বদলে গেছে।", "does not exist, or the name has changed.")}`}
            action={<Link style={btn} href="/people">{L(lang, "মানুষ খুঁজুন", "Find people")}</Link>} />
        )}
        {profile && (
          <>
            <section style={{ ...card, textAlign: "center", padding: "40px 24px", marginBottom: 20 }}>
              <div style={{ width: 72, height: 72, margin: "0 auto 14px" }}>
                <AvatarDisplay avatarUrl={profile.avatarUrl} avatarId={profile.avatarId} name={profile.displayName || profile.username} size={72} />
              </div>
              <h1 style={{ fontFamily: serif, fontSize: 30, margin: "0 0 4px" }}>{profile.displayName || profile.name || profile.username}</h1>
              <p style={{ color: C.muted, margin: "0 0 10px" }}>@{profile.username || username}</p>
              {profile.bio?.trim() && <p style={{ lineHeight: 1.7, margin: "0 0 16px", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{profile.bio.trim()}</p>}
              {paused ? (
                <p role="status" style={{ color: C.primary, fontWeight: 600, lineHeight: 1.7 }}>{L(lang, "এই ডাকবাক্স এখন বন্ধ আছে, নতুন চিঠি নেওয়া হচ্ছে না।", "This mailbox is paused and not accepting new letters right now.")}</p>
              ) : (
                <>
                  <Link style={{ ...btn, width: "100%", maxWidth: 360 }} href={`/compose?to=${encodeURIComponent(profile.username || username)}`}>
                    {L(lang, "চিঠি লিখুন", "Write a letter")}
                  </Link>
                  <p style={{ color: C.muted, fontSize: 14, lineHeight: 1.7, margin: "14px auto 0", maxWidth: 440 }}>
                    {L(lang, "আপনি বেনামীভাবে লিখতে পারেন, প্রাপক আপনার নাম দেখবেন না। অ্যাকাউন্ট ছাড়াও পাঠানো যায়।", "You can write anonymously; the recipient will not see your name. No account is needed to send.")}
                  </p>
                </>
              )}
              <div style={{ marginTop: 18 }}>
                <ShareSheet title={profile.displayName || `@${profile.username || username}`} text={L(lang, "আমাকে বেনামী চিঠি লিখুন", "Write me an anonymous letter")} url={`${origin}/${profile.username || username}`} lang={lang} cardText={L(lang, "আমাকে বেনামী চিঠি লিখুন", "Write me an anonymous letter")} theme="classic" username={profile.username || username} bio={profile.bio} avatarUrl={profile.avatarUrl} avatarId={profile.avatarId} />
              </div>
            </section>
            {publicLetters.length > 0 && (
              <section>
                <h2 style={{ fontFamily: serif, fontSize: 22 }}>{L(lang, "পাবলিক চিঠি", "Public letters")}</h2>
                {publicLetters.map((l) => <LetterRow key={String(l.id)} l={l} href={`/letters/${l.id}`} />)}
              </section>
            )}
            <p style={{ textAlign: "center" }}><Link style={btnGhost} href="/register">{L(lang, "নিজের ডাকবাক্স খুলুন", "Get your own mailbox")}</Link></p>
          </>
        )}
      </main>
    </>
  );
}
