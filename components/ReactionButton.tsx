"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { REACTIONS, reactionOf } from "@/lib/reactions";
import { L } from "@/components/screens/ui";

/**
 * Letter reactions (Karn 2027-01-02):
 * - tap: all reactions open immediately, no hold
 * - tray sits in the exact same place every time: CSS-anchored directly
 *   above the letter action bar, same left edge and same width as that
 *   bar, so it can never drift when the page scrolls or shifts
 * - tap an emoji: reacts (or changes), tray disappears at once
 * - tap your selected emoji in the tray: reaction removed
 * Keyboard: Enter/Space or Arrow Up/Down opens, arrows move,
 * Enter picks, Escape closes and returns focus.
 */
export default function ReactionButton({ lang, counts, mine, pending, compact, onReact }: {
  lang: string;
  counts: Record<string, number>;
  mine: string[];
  pending?: boolean;
  compact?: boolean;
  onReact: (kind: string, desired: boolean) => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const trayRef = useRef<HTMLDivElement | null>(null);

  const selected = reactionOf(mine[0]);
  const total = REACTIONS.reduce((sum, r) => sum + Number(counts[r.kind] || 0), 0);

  const close = useCallback(() => setOpen(false), []);

  const openTray = useCallback(() => setOpen(true), []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!trayRef.current?.contains(t) && !buttonRef.current?.contains(t)) close();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [open, close]);

  function tap() {
    if (open) close();
    else openTray();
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
        title={L(lang, "রিঅ্যাকশন বেছে নিন", "Choose a reaction")}
        aria-label={selected
          ? `${L(lang, selected.bn, selected.en)} ${total}`
          : `${L(lang, "রিঅ্যাকশন", "Reaction")}${total ? ` ${total}` : ""}`}
        aria-pressed={!!selected}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-busy={!!pending}
        disabled={!!pending}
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
        onClick={tap}>
        <span className="reaction-button-emoji" aria-hidden="true">{selected ? selected.emoji : "❤️"}</span>
        <span className="reaction-button-label">{selected ? L(lang, selected.bn, selected.en) : L(lang, "রিঅ্যাকশন", "React")}</span>
        {total > 0 && <strong>{total}</strong>}
      </button>
      {open && (
        <div ref={trayRef} className={`reaction-tray${compact ? " reaction-tray-compact" : ""}`} role="menu"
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
