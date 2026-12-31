"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Eye, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import ShareSheet from "@/components/ShareSheet";
import { AvatarDisplay } from "@/components/PresetAvatar";
import LetterPaper from "@/components/LetterPaper";
import FollowButton from "@/components/FollowButton";
import { FeatherIcon } from "@/components/FeatherIcon";
import { useLang } from "@/lib/i18n";
import { api, btn, btnGhost, narrow, L, Loading, ErrorBox, Empty, pickArray, pickObj, fmtDate, AnyRec, useMe } from "@/components/screens/ui";
import { canonicalOrigin } from "@/lib/site";
import { profileBioPreview } from "@/lib/profile";

const RESERVED = ["admin","api","app","help","support","lettershare","letter-share","mailbox","inbox","sent","drafts","write","compose","people","messages","notifications","settings","login","signin","register","share","letter","letters","feed","profile","public","about","privacy","terms","safety"];

function PublicLetterCard({ letter, lang }: { letter: AnyRec; lang: string }) {
  return (
    <article className="public-letter-card">
      <div className="public-letter-card-meta">
        <span><Eye size={15} aria-hidden="true" /> {Number(letter.views || 0)} {L(lang, "বার পড়া", "reads")}</span>
        <time dateTime={letter.createdAt}>{fmtDate(letter.createdAt, lang)}</time>
      </div>
      <Link href={`/letters/${letter.id}`} className="public-letter-link" aria-label={letter.subject || L(lang, "পাবলিক চিঠি", "Public letter")}>
        <LetterPaper
          theme={letter.theme || "classic"}
          lang={lang as "bn" | "en"}
          compact
          subject={letter.subject || L(lang, "একটি চিঠি", "A letter")}
          body={letter.body || ""}
          stampId={letter.stampId}
        />
      </Link>
    </article>
  );
}

export default function PublicProfilePage({ username }: { username: string }) {
  const { lang } = useLang(); const router = useRouter();
  const { me } = useMe();
  const [profile, setProfile] = useState<AnyRec | null>(null);
  const [publicLetters, setPublicLetters] = useState<AnyRec[]>([]);
  const [relationship, setRelationship] = useState({ following: false, followers: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const reserved = RESERVED.includes(username.toLowerCase());

  useEffect(() => {
    if (reserved) { setLoading(false); setNotFound(true); return; }
    api(`/api/people?username=${encodeURIComponent(username)}`).then((d) => {
      if (d?.redirectTo && d.redirectTo !== username.toLowerCase()) { router.replace(`/me/${d.redirectTo}`); return; }
      const exact = pickObj(d, ["profile", "user", "person"]);
      if (!exact || (!exact.username && !exact.displayName)) { setNotFound(true); return; }
      setProfile(exact);
      setPublicLetters(pickArray(d, ["publicLetters", "letters"]));
      setRelationship({ following: !!d.following, followers: Number(d.followers || 0) });
    }).catch((e: any) => { if (e.status === 404) setNotFound(true); else setError(e.message); })
      .finally(() => setLoading(false));
  }, [username, reserved, router]);

  const origin = typeof window !== "undefined" ? canonicalOrigin(window.location.origin) : "";
  const paused = profile?.paused || profile?.mailboxPaused;
  const profileUsername = profile?.username || username;
  const profileName = profile?.displayName || profile?.name || profileUsername;
  const isOwn = !!me?.username && me.username === profileUsername;
  return (
    <>
      <main style={narrow} className="public-profile-page">
        {loading && <Loading />}
        {error && <ErrorBox message={error} />}
        {!loading && notFound && (
          <Empty title={reserved ? L(lang, "এই নামটি সংরক্ষিত", "This name is reserved") : L(lang, "এই ডাকবাক্স পাওয়া যায়নি", "Mailbox not found")}
            body={reserved ? L(lang, "এটি Letter Share-এর নিজের পাতার নাম, কারো ডাকবাক্স নয়।", "This is one of Letter Share's own page names, not a person's mailbox.") : `@${username} ${L(lang, "নামে কেউ নেই, অথবা নামটি বদলে গেছে।", "does not exist, or the name has changed.")}`}
            action={<Link style={btn} href="/people">{L(lang, "মানুষ খুঁজুন", "Find people")}</Link>} />
        )}
        {profile && (
          <>
            <section className="public-profile-card" aria-labelledby="public-profile-name">
              <div className="public-profile-cover" aria-hidden="true"><span /><span /><span /></div>
              <div className="public-profile-body">
                <div className="public-profile-identity-row">
                  <div className="public-profile-avatar">
                    <AvatarDisplay avatarUrl={profile.avatarUrl} avatarId={profile.avatarId} name={profileName} size={82} />
                  </div>
                  <div className="public-profile-copy">
                    <div className="public-profile-title-row">
                      <div>
                        <h1 id="public-profile-name">{profileName}</h1>
                        <p className="public-profile-handle">@{profileUsername}</p>
                      </div>
                      <div className="public-profile-actions">
                        {!isOwn && profileUsername && (
                          <FollowButton username={profileUsername} initialFollowing={relationship.following}
                            signedIn={!!me} lang={lang} onError={setError}
                            onChange={(next) => setRelationship((r) => ({ following: next.following, followers: typeof next.followers === "number" ? next.followers : r.followers }))} />
                        )}
                        {!paused && <Link className="btn btn-primary public-profile-write" href={`/compose?to=${encodeURIComponent(profileUsername)}`}><FeatherIcon size={18} />{L(lang, "চিঠি লিখুন", "Write")}</Link>}
                      </div>
                    </div>
                    {profile.bio?.trim() && <p className="public-profile-bio">{profileBioPreview(profile.bio)}</p>}
                    <div className="public-profile-stats">
                      <span><Users size={15} aria-hidden="true" />{relationship.followers} {L(lang, "অনুসরণকারী", "followers")}</span>
                      <span>{publicLetters.length} {L(lang, "পাবলিক চিঠি", "public letters")}</span>
                    </div>
                  </div>
                </div>
                {paused && <p role="status" className="public-profile-paused">{L(lang, "এই ডাকবাক্স এখন বন্ধ আছে, নতুন চিঠি নেওয়া হচ্ছে না।", "This mailbox is paused and not accepting new letters right now.")}</p>}
                <div className="public-profile-share">
                  <ShareSheet title={profileName} text={L(lang, "আমাকে বেনামী চিঠি লিখুন", "Write me an anonymous letter")} url={`${origin}/${profileUsername}`} lang={lang} cardText={L(lang, "আমাকে বেনামী চিঠি লিখুন", "Write me an anonymous letter")} theme="classic" username={profileUsername} bio={profile.bio} avatarUrl={profile.avatarUrl} avatarId={profile.avatarId} />
                </div>
              </div>
            </section>
            <section className="public-profile-posts" aria-labelledby="public-posts-title">
              <div className="public-profile-posts-heading">
                <div>
                  <h2 id="public-posts-title">{L(lang, "পাবলিক চিঠি", "Public letters")}</h2>
                  <p>{L(lang, "এই প্রোফাইল থেকে প্রকাশিত চিঠি", "Letters published from this profile")}</p>
                </div>
              </div>
              {publicLetters.length > 0
                ? publicLetters.map((letter) => <PublicLetterCard key={String(letter.id)} letter={letter} lang={lang} />)
                : <div className="public-profile-empty"><p>{L(lang, "এখনো কোনো পাবলিক চিঠি নেই।", "No public letters yet.")}</p>{!isOwn && <span>{L(lang, "এই মানুষকে একটি চিঠি লিখে শুরু করুন।", "Start by writing this person a letter.")}</span>}</div>}
            </section>
            {!isOwn && <p className="public-profile-register"><Link style={btnGhost} href="/register">{L(lang, "নিজের ডাকবাক্স খুলুন", "Get your own mailbox")}</Link></p>}
          </>
        )}
      </main>
    </>
  );
}
