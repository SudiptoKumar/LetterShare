"use client";
// Real-time username availability: debounce 300ms, fixed-height status so
// the form never jumps, suggestions when taken, cooldown shown plainly.
import React, { useEffect, useRef, useState } from "react";
import { api, input, label, C, L } from "@/components/screens/ui";
import { usernameCooldownUntil } from "@/lib/profile";
import { CheckCircle2, LoaderCircle, XCircle } from "lucide-react";

export type UsernameState = "idle" | "checking" | "available" | "taken" | "invalid" | "error" | "current" | "cooldown";

export function UsernameField({ id, value, onChange, currentUsername, usernameChangedAt, lang, disabled, onState, required, idleHint }: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  currentUsername?: string;
  usernameChangedAt?: string | null;
  lang: string;
  disabled?: boolean;
  onState?: (state: UsernameState) => void;
  required?: boolean;
  idleHint?: string;
}) {
  const [state, setState] = useState<UsernameState>("idle");
  const [msg, setMsg] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const seq = useRef(0);
  const cooldownUntil = usernameCooldownUntil(usernameChangedAt);
  const normalized = value.trim().toLowerCase().replace(/^@+/, "").replace(/\s+/g, "");
  const isCurrent = !!currentUsername && normalized === currentUsername.toLowerCase();

  useEffect(() => { onState?.(state); }, [state, onState]);

  useEffect(() => {
    setSuggestions([]);
    if (!normalized) { setState("idle"); setMsg(""); return; }
    if (isCurrent) {
      setState("current");
      setMsg(L(lang, "এটাই আপনার বর্তমান নাম।", "This is your current username."));
      return;
    }
    if (cooldownUntil) {
      const date = new Date(cooldownUntil).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
      setState("cooldown");
      setMsg(L(lang, `নাম আবার বদলানো যাবে ${date} থেকে। ৩০ দিনে একবার।`, `You can change again from ${date}. One change every 30 days.`));
      return;
    }
    if (!/^[a-z0-9][a-z0-9._-]{1,28}[a-z0-9]$/.test(normalized)) {
      setState("invalid");
      setMsg(L(lang, "৩-৩০ অক্ষর: ছোট হাতের ইংরেজি, সংখ্যা, ডট, ড্যাশ, আন্ডারস্কোর।", "3-30 characters: lowercase letters, numbers, dot, dash, underscore."));
      return;
    }
    setState("checking");
    setMsg(L(lang, "দেখা হচ্ছে…", "Checking…"));
    const mine = ++seq.current;
    const timer = setTimeout(() => {
      api(`/api/username?check=${encodeURIComponent(normalized)}`)
        .then((d) => {
          if (seq.current !== mine) return;
          if (d?.available) {
            setState("available");
            setMsg(L(lang, "এই নামটি পাওয়া যাচ্ছে।", "This username is available."));
          } else {
            setState(d?.status === "invalid" || d?.status === "reserved" ? "invalid" : d?.status === "current" ? "current" : "taken");
            setMsg(d?.reason || L(lang, "এই নামটি পাওয়া যাচ্ছে না।", "This username is not available."));
            setSuggestions(Array.isArray(d?.suggestions) ? d.suggestions.slice(0, 3) : []);
          }
        })
        .catch(() => {
          if (seq.current !== mine) return;
          setState("error");
          setMsg(L(lang, "এখন যাচাই করা গেল না। আবার লিখে দেখুন।", "Could not check right now. Type again to retry."));
        });
    }, 300);
    return () => clearTimeout(timer);
  }, [normalized, isCurrent, cooldownUntil, lang]);

  const color = state === "available" || state === "current" ? "var(--secondary,#7A3B22)" : C.primary;
  return (
    <div>
      <label style={label} htmlFor={id}>{L(lang, "ব্যবহারকারীর নাম", "Username")}{required ? " *" : ""}</label>
      <div style={{ position: "relative" }}>
        <span aria-hidden="true" style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: C.muted, fontWeight: 700 }}>@</span>
        <input id={id} style={{ ...input, paddingLeft: 34 }} value={value} disabled={disabled}
          onChange={(e) => onChange(e.target.value.toLowerCase().replace(/^@/, "").replace(/\s/g, ""))}
          autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false}
          maxLength={30} required={required} aria-invalid={state === "taken" || state === "invalid"} aria-describedby={`${id}-status`} placeholder="username" />
      </div>
      <div id={`${id}-status`} aria-live="polite" style={{ minHeight: 66, marginTop: 6, fontSize: 14, lineHeight: 1.55, color: state === "idle" ? C.muted : color, fontWeight: state === "available" ? 700 : 500 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 7, minHeight: 24 }}>
          {state === "checking" && <LoaderCircle size={17} aria-hidden="true" className="username-spin" />}
          {(state === "available" || state === "current") && <CheckCircle2 size={17} aria-hidden="true" />}
          {(state === "taken" || state === "invalid" || state === "error" || state === "cooldown") && <XCircle size={17} aria-hidden="true" />}
          <span>{state === "idle" ? (idleHint || L(lang, "নাম বদলালে পুরোনো লিংক নতুন লিংকে পাঠাবে।", "Old link will redirect to the new one.")) : msg}</span>
        </span>
        {suggestions.length > 0 && (
          <span style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
            {suggestions.map((s) => (
              <button key={s} type="button" disabled={disabled} onClick={() => onChange(s)}
                style={{ minHeight: 36, padding: "6px 12px", borderRadius: 999, border: `1px solid ${C.border}`, background: C.paper, color: C.primary, fontWeight: 700, cursor: "pointer" }}>
                @{s}
              </button>
            ))}
          </span>
        )}
      </div>
    </div>
  );
}
