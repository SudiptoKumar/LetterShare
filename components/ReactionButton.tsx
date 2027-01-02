"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { REACTIONS, reactionOf } from "@/lib/reactions";
import { L } from "@/components/screens/ui";

/**
 * Facebook-exact reaction behaviour (Karn 2027-01-02):
 * - quick tap: default Love on, tap again removes your reaction
 * - press and hold 1 second: all seven emoji pop up above the button
 * - tap an emoji: reacts (or changes), tray disappears at once
 * - tap your selected emoji in the tray: reaction removed
 * Keyboard: Arrow Up/Down or Context Menu opens the tray, arrows move,
 * Enter picks, Escape closes and returns focus.
 */
export const REACTION_HOLD_MS = 1000;

export default function ReactionButton({ lang, counts, mine, pending, compact, onReact }: {
  lang: string;
  counts: Record<string, number>;
  mine: string[];
  pending?: boolean;
  compact?: boolean;
  onReact: (kind: string, desired: boolean) => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [trayStyle, setTrayStyle] = useState<React.CSSProperties>({});
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const trayRef = useRef<HTMLDivElement | null>(null);
  const holdTimer = useRef<number | null>(null);
  const holdFired = useRef(false);
  const pressStart = useRef<{ x: number; y: number } | null>(null);

  const selected = reactionOf(mine[0]);
  const total = REACTIONS.reduce((sum, r) => sum + Number(counts[r.kind] || 0), 0);

  const close = useCallback(() => setOpen(false), []);

  const openTray = useCallback(() => {
    const btn = buttonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const width = Math.min(344, window.innerWidth - 16);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    setTrayStyle({
      left,
      width,
      bottom: Math.max(8, window.innerHeight - rect.top + 10),
    });
    setOpen(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!trayRef.current?.contains(t) && !buttonRef.current?.contains(t)) close();
    };
    const onScroll = () => close();
    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [open, close]);

  useEffect(() => () => {
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
  }, []);

  function clearHold() {
    if (holdTimer.current !== null) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
    pressStart.current = null;
  }

  function startHold(e: React.PointerEvent) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    clearHold();
    holdFired.current = false;
    pressStart.current = { x: e.clientX, y: e.clientY };
    holdTimer.current = window.setTimeout(() => {
      holdFired.current = true;
      openTray();
      if (navigator.vibrate) navigator.vibrate(12);
    }, REACTION_HOLD_MS);
  }

  function moveHold(e: React.PointerEvent) {
    if (!pressStart.current) return;
    if (Math.hypot(e.clientX - pressStart.current.x, e.clientY - pressStart.current.y) > 12) clearHold();
  }

  function quickTap() {
    if (holdFired.current) {
      // The hold already opened the tray; this click is the release.
      holdFired.current = false;
      return;
    }
    if (open) { close(); return; }
    if (selected) void onReact(selected.kind, false);
    else void onReact("love", true);
  }

  function choose(kind: string) {
    close();
    void onReact(kind, mine[0] !== kind);
  }

  function trayKeyDown(e: React.KeyboardEvent) {
    const items = Array.from(trayRef.current?.querySelectorAll<HTMLButtonElement>("[role='menuitemradio']") || []);
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "Escape") {
      e.preventDefault(); close(); buttonRef.current?.focus();
    } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault(); items[(index + 1) % items.length]?.focus();
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault(); items[(index - 1 + items.length) % items.length]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault(); items[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault(); items[items.length - 1]?.focus();
    }
  }

  return (
    <span className="reaction-button-wrap">
      <button ref={buttonRef} type="button"
        className={`feed-action reaction-button${compact ? " reaction-button-compact" : ""}${selected ? " is-selected" : ""}`}
        title={L(lang, "চাপুন ভালোবাসা, ১ সেকেন্ড ধরে রাখুন সব রিঅ্যাকশন", "Tap for Love, hold 1 second for all reactions")}
        aria-label={selected
          ? `${L(lang, selected.bn, selected.en)} ${total}`
          : `${L(lang, "রিঅ্যাকশন", "Reaction")}${total ? ` ${total}` : ""}`}
        aria-pressed={!!selected}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-busy={!!pending}
        disabled={!!pending}
        onPointerDown={startHold}
        onPointerMove={moveHold}
        onPointerUp={clearHold}
        onPointerLeave={clearHold}
        onPointerCancel={clearHold}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "ContextMenu") {
            e.preventDefault();
            if (open) close();
            else {
              openTray();
              window.setTimeout(() => {
                const items = trayRef.current?.querySelectorAll<HTMLButtonElement>("[role='menuitemradio']");
                const start = selected ? REACTIONS.findIndex((r) => r.kind === selected.kind) : 1;
                items?.[Math.max(0, start)]?.focus();
              }, 0);
            }
          } else if (e.key === "Escape" && open) {
            e.preventDefault(); close();
          }
        }}
        onClick={quickTap}>
        <span className="reaction-button-emoji" aria-hidden="true">{selected ? selected.emoji : "❤️"}</span>
        <span className="reaction-button-label">{selected ? L(lang, selected.bn, selected.en) : L(lang, "ভালোবাসা", "Love")}</span>
        {total > 0 && <strong>{total}</strong>}
      </button>
      {open && (
        <div ref={trayRef} className="reaction-tray" role="menu" style={trayStyle}
          aria-label={L(lang, "সব রিঅ্যাকশন", "All reactions")} onKeyDown={trayKeyDown}>
          {REACTIONS.map((r, i) => {
            const count = Number(counts[r.kind] || 0);
            const active = mine[0] === r.kind;
            return (
              <button key={r.kind} type="button" role="menuitemradio" aria-checked={active}
                className={`reaction-tray-emoji${active ? " is-selected" : ""}`}
                style={{ animationDelay: `${i * 28}ms` }}
                title={L(lang, r.bn, r.en)}
                aria-label={`${L(lang, r.bn, r.en)}${count ? ` ${count}` : ""}`}
                onClick={() => choose(r.kind)}>
                <span aria-hidden="true">{r.emoji}</span>
                {count > 0 && <small>{count}</small>}
              </button>
            );
          })}
        </div>
      )}
    </span>
  );
}
