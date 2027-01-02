// Letter Share domain types. Plain data only; no framework imports.

export type Role = "user" | "admin";
export type Visibility = "private" | "public";
export type Identity = "anonymous" | "visible";
export type LetterStatus = "draft" | "delivered" | "published" | "hidden" | "deleted";
export type ReportStatus = "open" | "resolved" | "dismissed";
export type ReactionKind = "like" | "love" | "care" | "wow" | "sad" | "touched" | "nostalgic";

export const LETTER_THEMES = [
  "classic","inland","alpana","shapla","monsoon","midnight","love","ruled","torn","airmail","cream","yellow","eid","birthday","thanks","sorry","congrats",
] as const;
export type LetterTheme = (typeof LETTER_THEMES)[number];

export const LETTER_FONT_IDS = ["galada", "caveat", "kalam", "serif"] as const;
export type LetterFontId = (typeof LETTER_FONT_IDS)[number];

export interface User {
  id: string;
  email: string;
  /** scrypt hash, server-only. Never serialise a User directly to a client.
   * Empty for Firebase-only accounts (Firebase owns the credential). */
  passwordHash: string;
  /** Firebase Auth uid when this Neon user signs in through Firebase. */
  firebaseUid?: string | null;
  /** Email verified by Firebase (or false for older local accounts). */
  emailVerified?: boolean;
  role: Role;
  createdAt: string;
}

export interface Profile {
  userId: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  /** Preset vector avatar id (lib/avatars.ts). Uploaded photo wins. */
  avatarId?: string | null;
  previousUsernames?: string[];
  usernameChangedAt?: string | null;
  mailboxPaused: boolean;
  filterEnabled: boolean;
  allowMessages: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Public-safe profile fields. */
export interface PublicProfile {
  userId: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  avatarId: string | null;
  mailboxPaused: boolean;
  /** Bumped on every identity edit; versions share/OG URLs. */
  updatedAt: string;
}

/**
 * One recorded writing-replay event. `t` is milliseconds since the first
 * recorded change. Replay is opt-in per letter; the sender is told before
 * sending that deleted text is part of the replay. See lib/replay.ts.
 */
export interface ReplayEvent {
  t: number;
  type: "insert" | "delete" | "caret";
  /** Inserted text (insert events). */
  text?: string;
  /** Characters removed (delete events). */
  count?: number;
  /** Caret position in the field when the event happened. */
  pos?: number;
  /** Which field was edited. Missing means body (older letters). */
  field?: "body" | "subject" | "salutation";
}

export interface Letter {
  id: string;
  visibility: Visibility;
  /** Null for a guest sender. Internal: never expose for anonymous letters. */
  senderId: string | null;
  /**
   * Internal opaque key for blocking a guest sender (salted hash of the
   * sending client). Never exposed to any client.
   */
  senderKey: string | null;
  recipientId: string | null;
  subject: string;
  salutation?: string | null;
  /** Plain text only. HTML is stripped on write. */
  body: string;
  signOff?: string | null;
  theme: LetterTheme;
  /** Handwriting font chosen in the composer; persisted end to end. */
  fontId?: LetterFontId;
  /** Chosen old stamp id (lib/stamps.ts). Random resolves at send. */
  stampId?: string | null;
  identity: Identity;
  replyAllowed: boolean;
  allowHints?: boolean;
  hintMeta?: { deviceClass?: string; phonePlatform?: string; openedFrom?: string; sentAt?: string; batteryPercent?: number; batteryCharging?: boolean; screenMode?: string; writingSeconds?: number; erasedCount?: number; networkType?: string; coarseArea?: string; country?: string; region?: string; district?: string; city?: string; postcode?: string; isp?: string; org?: string; timezone?: string; mobile?: boolean; proxy?: boolean; hosting?: boolean } | null;
  /** Sanitized model label captured only when the sender allows hints. */
  deviceModel?: string | null;
  replayEnabled: boolean;
  replayEvents: ReplayEvent[];
  /** Unpredictable token for the share link. Null = share link revoked. */
  shareToken: string | null;
  /** User ids who trashed this letter for themselves only. */
  deletedFor?: string[];
  /** Unpredictable token the sender keeps to read replies / follow up. */
  receiptToken: string;
  status: LetterStatus;
  /** Client-generated idempotency key: a retried post returns the same letter. */
  clientRequestId?: string | null;
  tags: string[];
  views: number;
  /** Real saved count of actual shares (native/copy/channel/card), never sheet opens. */
  shareCount?: number;
  readAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Reply {
  stampId?: string | null;
  id: string;
  letterId: string;
  senderId: string | null;
  senderKey: string | null;
  body: string;
  identity: Identity;
  createdAt: string;
}

export interface Comment {
  id: string;
  letterId: string;
  authorId: string;
  /** Parent comment id for a reply; null = top-level comment. */
  parentId?: string | null;
  clientRequestId?: string | null;
  body: string;
  createdAt: string;
}

export interface CommentReaction {
  id: string;
  commentId: string;
  userId: string;
  kind: ReactionKind;
  createdAt: string;
}

export interface Follow {
  followerId: string;
  followingId: string;
  createdAt: string;
}

/** Per-account preferences that must survive device/restart (Neon). */
export interface UserPreferences {
  userId: string;
  language: "bn" | "en" | null;
  defaultTheme: LetterTheme | null;
  defaultFontId: LetterFontId | null;
  defaultStampId: string | null;
  allowHints: boolean | null;
  replayOn: boolean | null;
  updatedAt: string;
}

export interface Reaction {
  id: string;
  letterId: string;
  userId: string;
  kind: ReactionKind;
  createdAt: string;
}

export interface Save {
  id: string;
  letterId: string;
  userId: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  participantIds: [string, string];
  deletedFor?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  readAt: string | null;
  /** User ids who deleted this message for themselves only. */
  deletedFor?: string[];
  createdAt: string;
}

export type NotificationKind =
  | "letter"
  | "reply"
  | "comment"
  | "reaction"
  | "message"
  | "report"
  | "follow"
  | "comment_reaction";

export interface Notification {
  id: string;
  userId: string;
  kind: NotificationKind;
  text: string;
  letterId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface Block {
  id: string;
  blockerId: string;
  /** Set when blocking a signed-in sender. */
  blockedUserId: string | null;
  /** Set when blocking a guest sender by opaque sender key. */
  blockedSenderKey: string | null;
  createdAt: string;
}

export interface Report {
  id: string;
  letterId: string;
  reporterId: string | null;
  reason: string;
  status: ReportStatus;
  createdAt: string;
  resolvedAt: string | null;
  resolvedBy: string | null;
}

export interface Draft {
  id: string;
  userId: string;
  recipientUsername: string | null;
  visibility: Visibility;
  subject: string;
  salutation?: string | null;
  body: string;
  signOff?: string | null;
  theme: LetterTheme;
  fontId?: LetterFontId;
  identity: Identity;
  replyAllowed: boolean;
  replayEnabled: boolean;
  updatedAt: string;
}

export interface SessionRecord {
  id: string;
  /** SHA-256 of the cookie token. The raw token is never stored. */
  tokenHash: string;
  userId: string;
  expiresAt: string;
  createdAt: string;
}
