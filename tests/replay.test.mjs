import { test } from "node:test";
import assert from "node:assert/strict";
import {
  advanceReplay, diffEvents, emptyReplayState, ensureFinal, frameAt, replayDuration,
} from "../lib/replay.ts";
import { validateLetterInput, validateReplayEvents } from "../lib/validate.ts";

// A typed sequence with a pause, a deletion, a mid-text edit and a caret
// move, exactly as compose records it (t = ms since first change).
function typedEvents() {
  const events = [];
  let subject = "", body = "";
  const type = (field, next, t) => {
    const prev = field === "subject" ? subject : body;
    events.push(...diffEvents(prev, next, t, field));
    if (field === "subject") subject = next; else body = next;
  };
  type("subject", "Test", 0);
  type("subject", "Test letter", 400);
  type("body", "I", 900);
  type("body", "I just", 1500);
  // 3 second thinking pause: no events, playback must hold the frame.
  type("body", "I just want", 4500);
  type("body", "I just want to check", 5200);
  type("body", "I just want to chek", 5600); // erased "c"
  type("body", "I just want to check", 5900); // retyped
  events.push({ t: 6200, type: "caret", field: "body", pos: 2 });
  type("body", "I really just want to check", 6600); // mid-text insert
  type("body", "I really just want to check it works", 7300);
  return { events, subject, body };
}

test("replay: frames match writing at exact timestamps, pause holds", () => {
  const { events } = typedEvents();
  assert.equal(frameAt(events, 0).subject, "Test");
  assert.equal(frameAt(events, 399).subject, "Test");
  assert.equal(frameAt(events, 400).subject, "Test letter");
  assert.equal(frameAt(events, 899).body, "");
  assert.equal(frameAt(events, 900).body, "I");
  assert.equal(frameAt(events, 4499).body, "I just"); // pause: unchanged
  assert.equal(frameAt(events, 4500).body, "I just want");
  assert.equal(frameAt(events, 5600).body, "I just want to chek"); // deletion visible
  assert.equal(frameAt(events, 5900).body, "I just want to check");
  assert.equal(replayDuration(events), 7300);
});

test("replay: caret follows edits and explicit caret moves", () => {
  const { events } = typedEvents();
  assert.equal(frameAt(events, 5200).caret, "I just want to check".length);
  const moved = frameAt(events, 6200);
  assert.equal(moved.caret, 2);
  assert.equal(moved.field, "body");
  assert.equal(frameAt(events, 400).field, "subject");
  assert.equal(frameAt(events, 400).caret, "Test letter".length);
});

test("replay: final frame is the exact letter, spaces preserved", () => {
  const { events, subject, body } = typedEvents();
  const end = frameAt(events, Number.POSITIVE_INFINITY);
  assert.equal(end.subject, subject);
  assert.equal(end.body, body);
  // Typed spaces survive server validation (the old trim ran words together).
  const validated = validateReplayEvents([
    { t: 0, type: "insert", field: "body", pos: 0, text: "I" },
    { t: 100, type: "insert", field: "body", pos: 1, text: " " },
    { t: 200, type: "insert", field: "body", pos: 2, text: "just" },
  ]);
  assert.equal(frameAt(validated, 200).body, "I just");
});

test("replay: incremental playback and scrubbing backwards agree", () => {
  const { events } = typedEvents();
  let state = emptyReplayState();
  for (const ms of [0, 900, 3000, 5600, 7300]) {
    state = advanceReplay(state, events, ms);
    const frame = frameAt(events, ms);
    assert.equal(state.body, frame.body, `body at ${ms}`);
    assert.equal(state.subject, frame.subject, `subject at ${ms}`);
    assert.equal(state.caret, frame.caret, `caret at ${ms}`);
  }
  state = advanceReplay(state, events, 1500); // scrub back
  assert.equal(state.body, "I just");
  state = advanceReplay(state, events, 6600); // and forward again
  assert.equal(state.body, "I really just want to check");
});

test("replay: ensureFinal repairs a capture that missed edits", () => {
  const partial = diffEvents("", "Hello", 0, "body");
  const fixed = ensureFinal(partial, "Hello world", "Hi", 1000);
  const end = frameAt(fixed, Number.POSITIVE_INFINITY);
  assert.equal(end.body, "Hello world");
  assert.equal(end.subject, "Hi");
});

test("replay: server validation keeps caret, field and long pastes", () => {
  const paste = "x".repeat(1500);
  const validated = validateReplayEvents([
    { t: 10, type: "insert", field: "subject", pos: 0, text: "Hi" },
    { t: 20, type: "caret", field: "body", pos: 0 },
    { t: 30, type: "insert", field: "body", pos: 0, text: paste },
    { t: 40, type: "delete", field: "body", pos: 0, count: 1500 },
    { t: 50, type: "bogus", pos: 0 },
  ]);
  assert.equal(validated.length, 4);
  assert.equal(validated[0].field, "subject");
  assert.equal(validated[1].type, "caret");
  assert.equal(validated[2].text.length, 1500);
  assert.equal(validated[3].count, 1500);
});

test("replay: letter input ends playback on exact stored text", () => {
  const { events } = typedEvents();
  const { ok, value } = validateLetterInput({
    visibility: "private", recipientUsername: "kumar",
    subject: "Test letter", body: "I really just want to check it works",
    replayEnabled: true, replayEvents: events,
  });
  assert.equal(ok, true);
  const end = frameAt(value.replayEvents, Number.POSITIVE_INFINITY);
  assert.equal(end.body, value.body);
  assert.equal(end.subject, value.subject);
});
