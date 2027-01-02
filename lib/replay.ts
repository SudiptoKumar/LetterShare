// Writing replay engine: exact capture and playback of how a letter was
// written. Events are timestamped in milliseconds since the FIRST recorded
// change (not page load), so pauses between keystrokes replay as pauses and
// idle time before writing never inflates the duration.
//
// Event kinds:
// - insert: text inserted at pos in field (body | subject)
// - delete: count characters removed at pos in field
// - caret:  the writer moved the caret to pos in field (click / arrows /
//           selection), so playback shows the cursor where it really was

export type ReplayField = "body" | "subject" | "salutation";

export interface ReplayEvent {
  t: number;
  type: "insert" | "delete" | "caret";
  text?: string;
  count?: number;
  pos?: number;
  field?: ReplayField;
}

export interface ReplayFrame {
  body: string;
  subject: string;
  salutation: string;
  caret: number;
  field: ReplayField;
}

export const REPLAY_EVENTS_MAX = 20000;
export const REPLAY_TEXT_MAX = 6000;
export const REPLAY_TOTAL_TEXT_MAX = 240000;

/** Smallest changed range between two values, as delete + insert events. */
export function diffEvents(prev: string, next: string, t: number, field: ReplayField = "body"): ReplayEvent[] {
  let start = 0;
  while (start < prev.length && start < next.length && prev[start] === next[start]) start++;
  let prevEnd = prev.length;
  let nextEnd = next.length;
  while (prevEnd > start && nextEnd > start && prev[prevEnd - 1] === next[nextEnd - 1]) { prevEnd--; nextEnd--; }
  const out: ReplayEvent[] = [];
  if (prevEnd > start) out.push({ t, type: "delete", field, pos: start, count: prevEnd - start });
  if (nextEnd > start) out.push({ t, type: "insert", field, pos: start, text: next.slice(start, nextEnd) });
  return out;
}

export function replayDuration(events: ReplayEvent[]): number {
  let max = 0;
  for (const e of events) if (e.t > max) max = e.t;
  return max;
}

export interface ReplayState extends ReplayFrame {
  index: number;
  atMs: number;
}

export function emptyReplayState(): ReplayState {
  return { body: "", subject: "", salutation: "", caret: 0, field: "body", index: 0, atMs: 0 };
}

function applyOne(state: ReplayState, ev: ReplayEvent): void {
  const field: ReplayField = ev.field === "subject" || ev.field === "salutation" ? ev.field : "body";
  const text = field === "subject" ? state.subject : field === "salutation" ? state.salutation : state.body;
  const fallbackPos = ev.type === "delete" ? Math.max(0, text.length - (ev.count || 1)) : text.length;
  const pos = Math.max(0, Math.min(text.length, Number.isFinite(ev.pos) ? Number(ev.pos) : fallbackPos));
  if (ev.type === "delete") {
    const count = Math.max(0, Math.min(ev.count || 1, text.length - pos));
    const next = text.slice(0, pos) + text.slice(pos + count);
    if (field === "subject") state.subject = next; else if (field === "salutation") state.salutation = next; else state.body = next;
    state.caret = pos;
  } else if (ev.type === "insert") {
    const inserted = ev.text || "";
    const next = text.slice(0, pos) + inserted + text.slice(pos);
    if (field === "subject") state.subject = next; else if (field === "salutation") state.salutation = next; else state.body = next;
    state.caret = pos + inserted.length;
  } else {
    state.caret = pos;
  }
  state.field = field;
}

/**
 * Advance a replay state to uptoMs. Forward playback reuses the state
 * (incremental); scrubbing backwards restarts from zero. Events must be in
 * recorded order (non-decreasing t), which capture and validation guarantee.
 */
export function advanceReplay(state: ReplayState, events: ReplayEvent[], uptoMs: number): ReplayState {
  const next: ReplayState = uptoMs < state.atMs ? emptyReplayState() : { ...state };
  while (next.index < events.length && events[next.index].t <= uptoMs) {
    applyOne(next, events[next.index]);
    next.index++;
  }
  next.atMs = uptoMs;
  return next;
}

/** Frame at an exact timestamp, from scratch. */
export function frameAt(events: ReplayEvent[], uptoMs: number): ReplayFrame {
  const s = advanceReplay(emptyReplayState(), events, uptoMs);
  return { body: s.body, subject: s.subject, salutation: s.salutation, caret: s.caret, field: s.field };
}

/**
 * Guarantee playback ends on the exact sent text. If capture missed anything
 * (restored draft without events, event cap, trimmed subject), append the
 * correcting diff at the end time instead of replaying a wrong letter.
 */
export function ensureFinal(events: ReplayEvent[], body: string, subject: string, endMs: number, salutation = ""): ReplayEvent[] {
  if (!events.length && !body && !subject && !salutation) return events;
  const end = Math.max(endMs, replayDuration(events));
  const frame = frameAt(events, Number.POSITIVE_INFINITY);
  const hasSalutation = events.some((e) => e.field === "salutation");
  // The salutation is on the paper before writing starts. With no captured
  // salutation edit, show the exact final salutation from t=0.
  const salutationFixes = hasSalutation
    ? diffEvents(frame.salutation, salutation, end, "salutation")
    : salutation ? diffEvents("", salutation, 0, "salutation") : [];
  const fixes = [
    ...diffEvents(frame.subject, subject, end, "subject"),
    ...diffEvents(frame.body, body, end, "body"),
    ...salutationFixes,
  ];
  return fixes.length ? [...events, ...fixes].sort((a, b) => a.t - b.t) : events;
}

/** Server-side sanitising: keep order, fields and caret moves, cap sizes. */
export function normalizeReplayEvents(raw: unknown, sanitizeText: (s: string) => string): ReplayEvent[] {
  if (!Array.isArray(raw)) return [];
  const events: ReplayEvent[] = [];
  let totalText = 0;
  for (const item of raw.slice(0, REPLAY_EVENTS_MAX)) {
    if (!item || typeof item !== "object") continue;
    const e = item as Record<string, unknown>;
    const t = typeof e.t === "number" && Number.isFinite(e.t) ? Math.max(0, Math.min(Math.round(e.t), 3_600_000)) : 0;
    const pos = typeof e.pos === "number" && Number.isFinite(e.pos) ? Math.max(0, Math.min(Math.floor(e.pos), REPLAY_TEXT_MAX)) : null;
    const field: ReplayField = e.field === "subject" || e.field === "salutation" ? e.field : "body";
    if (e.type === "insert" && typeof e.text === "string" && e.text.length > 0) {
      const text = sanitizeText(e.text).slice(0, REPLAY_TEXT_MAX);
      if (!text || totalText + text.length > REPLAY_TOTAL_TEXT_MAX) continue;
      totalText += text.length;
      events.push({ t, type: "insert", field, text, ...(pos === null ? {} : { pos }) });
    } else if (e.type === "delete") {
      const count = typeof e.count === "number" ? Math.max(1, Math.min(Math.floor(e.count), REPLAY_TEXT_MAX)) : 1;
      events.push({ t, type: "delete", field, count, ...(pos === null ? {} : { pos }) });
    } else if (e.type === "caret" && pos !== null) {
      events.push({ t, type: "caret", field, pos });
    }
  }
  // Stable sort: same-timestamp delete-then-insert pairs keep recorded order.
  return events.sort((a, b) => a.t - b.t);
}
