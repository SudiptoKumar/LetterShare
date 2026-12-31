"use client";
import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Pencil, X } from "lucide-react";
import { useRouter } from "next/navigation";
import ShareSheet from "@/components/ShareSheet";
import { UsernameField, type UsernameState } from "@/components/UsernameField";
import { useLang } from "@/lib/i18n";
import { firebaseSignOut } from "@/lib/firebase-client";
import { api, applyProfileResponse, btn, btnGhost, card, input, label, narrow, L, ErrorBox, SignInPrompt, PageHead, ProfileSkeleton, cacheMe, useMe } from "@/components/screens/ui";
import { AvatarDisplay, AvatarPicker } from "@/components/PresetAvatar";
import type { PresetAvatarId } from "@/lib/avatars";
import { BIO_MAX, DISPLAY_NAME_MAX, validateBio, validateDisplayName } from "@/lib/profile";
import { canonicalOrigin } from "@/lib/site";
import { profileBioPreview } from "@/lib/profile";

/** Shrink an uploaded photo in the browser so Neon stores a small avatar. */
async function compressAvatar(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const size = Math.min(512, side);
  const canvas = document.createElement("canvas");
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close();
  for (const quality of [0.86, 0.72, 0.58, 0.44]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= 240 * 1024) return blob;
  }
  throw new Error("That image is still too large. Please choose a smaller one.");
}

export default function ProfilePage() {
  const { lang } = useLang();
  const router = useRouter();
  const { me, state, error: meError, reload } = useMe();
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [usernameState, setUsernameState] = useState<UsernameState>("idle");
  const [bio, setBio] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarId, setAvatarId] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const avatarGuard = useRef(false);
  const dirty = useRef(false);
  const loadedFor = useRef("");

  useEffect(() => {
    if (!me?.username) return;
    if (loadedFor.current === me.username && dirty.current) return;
    loadedFor.current = me.username;
    setDisplayName(me.displayName || me.name || "");
    setUsername(me.username);
    setBio(me.bio || "");
    setAvatarUrl(me.avatarUrl || me.avatar || null);
    setAvatarId(me.avatarId || null);
  }, [me]);

  const usernameChanged = !!me?.username && username.trim().toLowerCase() !== me.username;
  const usernameBlocked = usernameChanged && usernameState !== "available";

  async function save(e: React.FormEvent) {
    e.preventDefault(); setError(""); setNotice("");
    const name = validateDisplayName(displayName);
    if (!name.ok) { setError(L(lang, "দেখানো নাম খালি রাখা যাবে না, সর্বোচ্চ ৬০ অক্ষর।", name.error!)); return; }
    const cleanBio = validateBio(bio);
    if (!cleanBio.ok) { setError(L(lang, "নিজের সম্পর্কে সর্বোচ্চ ২৮০ অক্ষর।", cleanBio.error!)); return; }
    if (usernameBlocked) { setError(L(lang, "ব্যবহারকারীর নামটি আগে ঠিক করুন।", "Fix the username first.")); return; }
    setBusy(true);
    try {
      const data = await api("/api/mailbox", { method: "PATCH", body: JSON.stringify({
        displayName: name.value, bio: cleanBio.value,
        ...(usernameChanged ? { username: username.trim().toLowerCase() } : {}),
      }) });
      const next = applyProfileResponse(data);
      dirty.current = false;
      if (next?.username) { loadedFor.current = next.username; setUsername(next.username); }
      setDisplayName(name.value); setBio(cleanBio.value); setEditing(false);
      setNotice(L(lang, "প্রোফাইল সংরক্ষিত হয়েছে।", "Profile saved."));
    } catch (err: any) { setError(err.message); } finally { setBusy(false); }
  }

  function pickAvatar(file: File | null) {
    setAvatarError(""); setAvatarFile(null);
    if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    setAvatarPreview("");
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setAvatarError(L(lang, "শুধু PNG, JPG বা WebP ছবি দেওয়া যাবে।", "Only PNG, JPG or WebP images are allowed.")); return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setAvatarError(L(lang, "ছবিটি ৮ MB-এর চেয়ে বড়। ছোট ছবি দিন।", "That image is larger than 8 MB. Please choose a smaller one.")); return;
    }
    setAvatarFile(file); setAvatarPreview(URL.createObjectURL(file));
  }
  async function uploadAvatar() {
    if (!avatarFile || avatarGuard.current) return;
    avatarGuard.current = true; setAvatarBusy(true); setAvatarError(""); setNotice("");
    try {
      const small = await compressAvatar(avatarFile);
      const form = new FormData();
      form.append("avatar", small, "avatar.jpg");
      const res = await fetch("/api/avatar", { method: "POST", credentials: "same-origin", cache: "no-store", body: form });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || data?.message || `${L(lang, "আপলোড ব্যর্থ হয়েছে", "Upload failed")} (${res.status})`);
      applyProfileResponse(data);
      setAvatarUrl(data?.avatarUrl || data?.profile?.avatarUrl || null);
      setAvatarId(null); setAvatarFile(null); setAvatarPreview("");
      setNotice(L(lang, "প্রোফাইল ছবি বদলেছে।", "Profile picture updated."));
    } catch (err: any) { setAvatarError(err.message); }
    finally { avatarGuard.current = false; setAvatarBusy(false); }
  }
  async function pickPreset(id: PresetAvatarId) {
    if (avatarBusy || avatarGuard.current) return;
    avatarGuard.current = true;
    const prevId = avatarId; const prevUrl = avatarUrl;
    setAvatarId(id); setAvatarUrl(null); setAvatarPreview(""); setAvatarFile(null); setAvatarBusy(true); setAvatarError(""); setNotice("");
    try {
      const data = await api("/api/avatar", { method: "POST", body: JSON.stringify({ avatarId: id }) });
      applyProfileResponse(data);
      setNotice(L(lang, "অ্যাভাটার বদলেছে।", "Avatar updated."));
    } catch (err: any) {
      setAvatarId(prevId); setAvatarUrl(prevUrl); setAvatarError(err.message);
    } finally { avatarGuard.current = false; setAvatarBusy(false); }
  }

  async function removeAvatar() {
    if (avatarBusy) return;
    setAvatarBusy(true); setAvatarError(""); setNotice("");
    try {
      const data = await api("/api/avatar", { method: "DELETE", body: "{}" });
      applyProfileResponse(data);
      setAvatarUrl(null); setAvatarId(null); setAvatarFile(null); setAvatarPreview("");
      setNotice(L(lang, "প্রোফাইল ছবি সরানো হয়েছে।", "Profile picture removed."));
    } catch (err: any) { setAvatarError(err.message); }
    finally { setAvatarBusy(false); }
  }
  function beginEdit() {
    setError(""); setNotice(""); dirty.current = false; setEditing(true);
  }
  function cancelEdit() {
    if (me) { setDisplayName(me.displayName || me.name || ""); setUsername(me.username || ""); setBio(me.bio || ""); setAvatarUrl(me.avatarUrl || me.avatar || null); setAvatarId(me.avatarId || null); }
    dirty.current = false; setAvatarFile(null); setAvatarPreview(""); setError(""); setAvatarError(""); setEditing(false);
  }
  async function signOut() {
    setBusy(true);
    try { cacheMe(null); await firebaseSignOut(lang); await api("/api/auth/logout", { method: "POST", body: "{}" }); router.push("/"); router.refresh(); }
    catch (err: any) { setError(err.message); setBusy(false); }
  }

  const origin = typeof window !== "undefined" ? canonicalOrigin(window.location.origin) : "";
  const shownName = displayName.trim() || me?.displayName || me?.username || "";
  const shownBio = bio.trim();
  const bioPreview = profileBioPreview(shownBio);

  return (
    <main style={narrow} className="profile-settings-page">
      <PageHead title={L(lang, "আমার প্রোফাইল", "My profile")} />
      {state === "loading" && <ProfileSkeleton />}
      {state === "out" && <div className="stable-profile"><SignInPrompt next="/profile" /></div>}
      {state === "error" && <ErrorBox message={meError} onRetry={reload} />}
      {state === "in" && me && (
        <>
          <section className="profile-social-card" style={card} aria-labelledby="profile-name">
            <div className="profile-social-cover profile-cover--alpana" aria-hidden="true" style={{ display: "grid", placeItems: "center", overflow: "hidden" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="profile-cover-alpana" src="/alpona-hero.svg" alt="" width={360} height={360} style={{ width: 360, height: 360, maxWidth: "none", objectFit: "cover", objectPosition: "center 42%", opacity: 0.55, display: "block" }} />
            </div>
            <div className="profile-social-body">
              <div className="profile-social-identity">
                <span className="profile-avatar-wrap" style={{ position: "relative", display: "inline-flex", flex: "none" }}>
                  <AvatarDisplay avatarUrl={avatarPreview || avatarUrl} avatarId={avatarId} name={shownName} size={88} />
                  <button type="button" className="icon-btn profile-edit-trigger profile-edit-trigger--avatar" onClick={beginEdit} aria-label={L(lang, "প্রোফাইল সম্পাদনা", "Edit profile")} title={L(lang, "প্রোফাইল সম্পাদনা", "Edit profile")} style={{ position: "absolute", right: -4, bottom: -2, zIndex: 4, display: "grid", placeItems: "center", width: 36, height: 36, minWidth: 36, minHeight: 36, padding: 0, borderRadius: "50%", border: "1px solid var(--border)", background: "var(--paper)", color: "var(--primary)", boxShadow: "0 4px 12px rgba(90,58,28,.18)", cursor: "pointer" }}>
                    <Pencil size={16} aria-hidden="true" />
                  </button>
                </span>
                <div className="profile-social-copy">
                  <div className="profile-social-title-row">
                    <div style={{ minWidth: 0 }}>
                      <h1 id="profile-name" className="profile-name-line" title={shownName} style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%" }}>{shownName}</h1>
                      <p>@{me.username}{me.role === "admin" ? ` · ${L(lang, "অ্যাডমিন", "Admin")}` : ""}</p>
                    </div>
                  </div>
                  {shownBio && <p className="profile-social-bio">{bioPreview}</p>}
                </div>
              </div>
              <div className="profile-social-links profile-button-grid" style={{ display: "grid", gridTemplateColumns: `repeat(${me.username ? 3 : 2},minmax(0,1fr))`, gridAutoRows: "1fr", gap: 8 }}>
                <Link className="profile-button-grid-item" style={{ ...btn, width: "100%", height: "100%", minWidth: 0, boxSizing: "border-box", paddingInline: 8, textAlign: "center", overflowWrap: "anywhere" }} href="/mailbox">{L(lang, "ডাকবাক্স", "Mailbox")}</Link>
                {me.username && <Link className="profile-button-grid-item" style={{ ...btnGhost, width: "100%", height: "100%", minWidth: 0, boxSizing: "border-box", paddingInline: 8, textAlign: "center", overflowWrap: "anywhere" }} href={`/me/${me.username}`}>{L(lang, "পাবলিক প্রোফাইল", "Public profile")}</Link>}
                <Link className="profile-button-grid-item" style={{ ...btnGhost, width: "100%", height: "100%", minWidth: 0, boxSizing: "border-box", paddingInline: 8, textAlign: "center", overflowWrap: "anywhere" }} href="/settings">{L(lang, "সেটিংস", "Settings")}</Link>
              </div>
              {me.username && <div className="profile-social-share">
                <ShareSheet title={shownName || `@${me.username}`} text={L(lang, "আমাকে বেনামী চিঠি লিখুন", "Write me an anonymous letter")}
                  url={`${origin}/${me.username}`} lang={lang} theme="classic"
                  username={me.username} bio={shownBio} avatarUrl={avatarUrl} avatarId={avatarId} />
              </div>}
            </div>
          </section>

          {editing && (
            <form onSubmit={save} style={card} className="profile-edit-panel">
              <div className="profile-edit-heading">
                <div><h2>{L(lang, "প্রোফাইল সম্পাদনা", "Edit profile")}</h2><p>{L(lang, "আপনার পরিচয় ও অ্যাভাটার এক জায়গা থেকে সাজান।", "Update your identity and avatar in one place.")}</p></div>
                <button type="button" className="icon-btn" onClick={cancelEdit} aria-label={L(lang, "বন্ধ করুন", "Close")}><X size={20} aria-hidden="true" /></button>
              </div>
              {error && <ErrorBox message={error} />}
              {notice && <p role="status" className="profile-notice">{notice}</p>}
              <div className="profile-edit-avatar">
                <AvatarDisplay avatarUrl={avatarPreview || avatarUrl} avatarId={avatarId} name={shownName} size={72} />
                <div><strong>{L(lang, "প্রোফাইল ছবি", "Avatar")}</strong><p>{L(lang, "আইকন বাছুন, অথবা নিজের ছবি দিন।", "Choose an icon, or upload your own picture.")}</p></div>
              </div>
              <AvatarPicker value={avatarUrl || avatarPreview ? null : avatarId} onPick={pickPreset} lang={lang} busy={avatarBusy} />
              <label style={label} htmlFor="avatar">{L(lang, "নিজের ছবি দিন (PNG/JPG/WebP)", "Upload your own picture (PNG/JPG/WebP)")}</label>
              <input id="avatar" type="file" accept="image/png,image/jpeg,image/webp" disabled={avatarBusy}
                onChange={(e) => pickAvatar(e.target.files?.[0] || null)} style={{ maxWidth: "100%", fontSize: 14 }} />
              <div className="profile-button-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,160px),1fr))", gridAutoRows: "1fr", gap: 10, marginTop: 10 }}>
                {avatarFile && (
                  <button type="button" className="profile-button-grid-item" style={{ ...btn, width: "100%", height: "100%", boxSizing: "border-box", opacity: avatarBusy ? 0.65 : 1 }} disabled={avatarBusy} aria-busy={avatarBusy} onClick={uploadAvatar}>
                    {avatarBusy ? L(lang, "আপলোড হচ্ছে…", "Uploading…") : L(lang, "ছবিটি আপলোড করুন", "Upload this picture")}
                  </button>
                )}
                {(avatarUrl || avatarId) && !avatarFile && (
                  <button type="button" className="profile-button-grid-item" style={{ ...btnGhost, width: "100%", height: "100%", boxSizing: "border-box", opacity: avatarBusy ? 0.65 : 1 }} disabled={avatarBusy} onClick={removeAvatar}>
                    {L(lang, "ছবি সরান", "Remove picture")}
                  </button>
                )}
              </div>
              {avatarError && <p role="alert" className="profile-error">{avatarError}</p>}
              <label style={label} htmlFor="dn">{L(lang, "দেখানো নাম", "Display name")}</label>
              <input id="dn" style={input} value={displayName} maxLength={DISPLAY_NAME_MAX} onChange={(e) => { dirty.current = true; setDisplayName(e.target.value); }} />
              <p className="profile-counter">{Array.from(displayName).length}/{DISPLAY_NAME_MAX}</p>
              <div className="username-status-plain">
                <UsernameField id="un" value={username} lang={lang} disabled={busy} currentUsername={me.username} usernameChangedAt={me.usernameChangedAt}
                  onChange={(v) => { dirty.current = true; setUsername(v); }} onState={setUsernameState} />
              </div>
              <label style={label} htmlFor="bio">{L(lang, "নিজের সম্পর্কে", "Bio")}</label>
              <textarea id="bio" style={{ ...input, minHeight: 90, lineHeight: 1.7 }} value={bio} maxLength={BIO_MAX}
                placeholder={L(lang, "নিজের সম্পর্কে এক লাইন লিখুন", "One line about you")} onChange={(e) => { dirty.current = true; setBio(e.target.value); }} />
              <p className="profile-counter">{Array.from(bio).length}/{BIO_MAX}</p>
              <div className="profile-edit-actions profile-button-grid" style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gridAutoRows: "1fr", gap: 10 }}>
                <button type="button" className="profile-button-grid-item" style={{ ...btnGhost, width: "100%", height: "100%", minWidth: 0, boxSizing: "border-box" }} onClick={cancelEdit}>{L(lang, "বাতিল", "Cancel")}</button>
                <button type="submit" className="profile-button-grid-item" style={{ ...btn, width: "100%", height: "100%", minWidth: 0, boxSizing: "border-box", opacity: busy || usernameBlocked ? 0.65 : 1 }} disabled={busy || usernameBlocked} aria-busy={busy}>
                  {busy ? L(lang, "সংরক্ষণ হচ্ছে…", "Saving…") : L(lang, "সংরক্ষণ করুন", "Save profile")}
                </button>
              </div>
            </form>
          )}
          {!editing && notice && <p role="status" className="profile-notice">{notice}</p>}
          <button type="button" className="profile-sign-out sign-out-full" style={{ ...btnGhost, display: "flex", width: "100%", boxSizing: "border-box", marginTop: 18 }} onClick={signOut} disabled={busy}>{L(lang, "সাইন আউট", "Sign out")}</button>
        </>
      )}
    </main>
  );
}
