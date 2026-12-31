"use client";
import React, { useRef, useState } from "react";
import { UserCheck, UserPlus } from "lucide-react";
import { api, L } from "@/components/screens/ui";

/** Desired-state follow toggle, shared by feed cards and the letter page. */
export default function FollowButton({ username, initialFollowing, signedIn, lang, onError, onChange, iconOnly }: {
  username?: string | null;
  initialFollowing?: boolean;
  signedIn: boolean;
  lang: string;
  onError?: (message: string) => void;
  onChange?: (next: { following: boolean; followers?: number }) => void;
  /** LinkedIn-style: icon-only circle at the right of the post header. */
  iconOnly?: boolean;
}) {
  const [following, setFollowing] = useState(!!initialFollowing);
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  if (!username) return null;

  async function toggle() {
    if (!signedIn) { onError?.(L(lang, "অনুসরণ করতে সাইন ইন করুন।", "Sign in to follow.")); return; }
    if (inFlight.current) return;
    inFlight.current = true; setPending(true);
    const desired = !following;
    try {
      const d = await api("/api/people", {
        method: "POST",
        body: JSON.stringify({ username, desired }),
      });
      const nextFollowing = typeof d?.following === "boolean" ? d.following : desired;
      setFollowing(nextFollowing);
      onChange?.({ following: nextFollowing, followers: typeof d?.followers === "number" ? d.followers : undefined });
    } catch (e: any) {
      onError?.(e?.message || L(lang, "অনুসরণ সংরক্ষিত হয়নি।", "Follow was not saved."));
    } finally {
      inFlight.current = false; setPending(false);
    }
  }

  return (
    <button type="button" className={iconOnly ? "feed-action feed-follow feed-follow-icon" : "feed-action feed-follow"} aria-pressed={following}
      aria-busy={pending} disabled={pending} onClick={toggle} title={following ? L(lang, "অনুসরণ করছেন", "Following") : L(lang, "অনুসরণ", "Follow")}
      aria-label={following
        ? L(lang, `@${username}-কে অনুসরণ করছেন, বন্ধ করতে চাপুন`, `Following @${username}, tap to unfollow`)
        : L(lang, `@${username}-কে অনুসরণ করুন`, `Follow @${username}`)}>
      {following ? <UserCheck size={iconOnly ? 20 : 16} aria-hidden="true" /> : <UserPlus size={iconOnly ? 20 : 16} aria-hidden="true" />}
      {!iconOnly && <span className="feed-follow-text">{following ? L(lang, "অনুসরণ করছেন", "Following") : L(lang, "অনুসরণ", "Follow")}</span>}
    </button>
  );
}
