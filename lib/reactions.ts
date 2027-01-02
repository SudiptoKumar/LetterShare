import type { ReactionKind } from "@/lib/types";

/** Letter reactions (Karn 2027-01-02): no Haha, no Angry.
 * Like, Love, Care, Wow, Sad plus two letter feelings:
 * Touched (মন ছুঁয়েছে) and Nostalgic (স্মৃতি). */
export const REACTIONS: { kind: ReactionKind; emoji: string; bn: string; en: string }[] = [
  { kind: "like", emoji: "👍", bn: "পছন্দ", en: "Like" },
  { kind: "love", emoji: "❤️", bn: "ভালোবাসা", en: "Love" },
  { kind: "care", emoji: "🥰", bn: "যত্ন", en: "Care" },
  { kind: "wow", emoji: "😮", bn: "অবাক", en: "Wow" },
  { kind: "sad", emoji: "😢", bn: "দুঃখ", en: "Sad" },
  { kind: "touched", emoji: "🥹", bn: "মন ছুঁয়েছে", en: "Touched" },
  { kind: "nostalgic", emoji: "📜", bn: "স্মৃতি", en: "Nostalgic" },
];

export const REACTION_KINDS = REACTIONS.map((r) => r.kind);

export function isReactionKind(value: unknown): value is ReactionKind {
  return typeof value === "string" && (REACTION_KINDS as string[]).includes(value);
}

export function reactionOf(kind: string | null | undefined) {
  return REACTIONS.find((r) => r.kind === kind) || null;
}
