import type { ReactionKind } from "@/lib/types";

/** Facebook's seven reactions, in Facebook's order. */
export const REACTIONS: { kind: ReactionKind; emoji: string; bn: string; en: string }[] = [
  { kind: "like", emoji: "👍", bn: "পছন্দ", en: "Like" },
  { kind: "love", emoji: "❤️", bn: "ভালোবাসা", en: "Love" },
  { kind: "care", emoji: "🥰", bn: "যত্ন", en: "Care" },
  { kind: "haha", emoji: "😆", bn: "হাসি", en: "Haha" },
  { kind: "wow", emoji: "😮", bn: "অবাক", en: "Wow" },
  { kind: "sad", emoji: "😢", bn: "দুঃখ", en: "Sad" },
  { kind: "angry", emoji: "😡", bn: "রাগ", en: "Angry" },
];

export const REACTION_KINDS = REACTIONS.map((r) => r.kind);

export function isReactionKind(value: unknown): value is ReactionKind {
  return typeof value === "string" && (REACTION_KINDS as string[]).includes(value);
}

export function reactionOf(kind: string | null | undefined) {
  return REACTIONS.find((r) => r.kind === kind) || null;
}
