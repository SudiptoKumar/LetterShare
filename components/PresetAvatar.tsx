"use client";
// Preset avatars: Karn supplied SVG set, served exact from /avatars.
// Legacy motif ids resolve forward in lib/avatars.ts.
import React from "react";
import { PRESET_AVATARS, presetAvatar, type PresetAvatarId } from "@/lib/avatars";

export function PresetAvatar({ id, size = 44, label }: { id: string | null | undefined; size?: number; label?: string }) {
  const meta = presetAvatar(id);
  if (!meta) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={meta.src} alt={label || ""} width={size} height={size} loading="lazy" decoding="async"
      aria-hidden={label ? undefined : true}
      style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover", display: "block", flex: "none" }} />
  );
}

/** Uploaded photo wins, then preset avatar, then initial. Fixed size always. */
export function AvatarDisplay({ avatarUrl, avatarId, name, size = 44 }: {
  avatarUrl?: string | null; avatarId?: string | null; name?: string | null; size?: number;
}) {
  if (avatarUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={avatarUrl} alt="" width={size} height={size}
      style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover", display: "block", flex: "none" }} />;
  }
  if (presetAvatar(avatarId)) return <PresetAvatar id={avatarId} size={size} />;
  return (
    <span aria-hidden="true" style={{ width: size, height: size, borderRadius: "50%", background: "var(--parchment,#EFE3CC)", color: "var(--primary,#A63A2E)", display: "inline-flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--font-serif,'Noto Serif Bengali',serif)", fontWeight: 700, fontSize: Math.round(size * 0.42), flex: "none" }}>
      {String(name || "?").trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

export function AvatarPicker({ value, onPick, lang, busy }: {
  value: string | null; onPick: (id: PresetAvatarId) => void; lang: string; busy?: boolean;
}) {
  const selected = presetAvatar(value)?.id ?? null;
  return (
    <div className="avatar-picker-wrap">
      <div className="avatar-picker" role="radiogroup" aria-label={lang === "bn" ? "প্রোফাইল ছবি বেছে নিন" : "Choose an avatar"}>
        {PRESET_AVATARS.map((a) => (
          <button key={a.id} type="button" role="radio" aria-checked={selected === a.id} disabled={busy}
            aria-label={lang === "bn" ? `${a.name} প্রোফাইল ছবি` : `${a.name} avatar`}
            className={selected === a.id ? "avatar-choice is-selected" : "avatar-choice"}
            onClick={() => onPick(a.id)}>
            <PresetAvatar id={a.id} size={56} />
          </button>
        ))}
      </div>
    </div>
  );
}
