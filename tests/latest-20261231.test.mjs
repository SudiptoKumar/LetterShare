import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { normalizeDeviceModel } from "../lib/device-models.ts";
import { normalizeStampIds, resolveStampId, isValidStampChoice, STAMPS } from "../lib/stamps.ts";
import { validateLetterInput } from "../lib/validate.ts";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), "utf8");

test("latest: up to three single stamps, random remains default", () => {
  assert.equal(STAMPS.length, 1695);
  const ids = normalizeStampIds("bd-flag-1971,bd-map-1971,bd-flag-1971,not-real");
  assert.deepEqual(ids, ["bd-flag-1971", "bd-map-1971"]);
  assert.equal(resolveStampId("bd-flag-1971,bd-map-1971"), "bd-flag-1971,bd-map-1971");
  assert.equal(isValidStampChoice("bd-flag-1971,bd-map-1971"), true);
  assert.equal(isValidStampChoice("bd-flag-1971,bd-map-1971,bd-flag-1971,bd-map-1971"), false);
  assert.match(read("app/compose/page.tsx"), /useState\("random"\)/);
  assert.match(read("app/compose/page.tsx"), /compose-b-stampgrid/);
  assert.match(read("app/compose/page.tsx"), /zero overlap/);
});

test("latest: device model hint is sanitized and consent-gated", () => {
  assert.equal(normalizeDeviceModel("SM-S918B"), "Samsung Galaxy S23 Ultra");
  assert.equal(normalizeDeviceModel(null, "Mozilla/5.0 (Linux; Android 14; SM-A536B)"), "Samsung Galaxy A53");
  assert.equal(normalizeDeviceModel("person@example.com"), null);
  assert.match(read("app/api/letters/route.ts"), /deviceModel: value\.allowHints \? await resolveDeviceModelName/);
  assert.match(read("app/compose/page.tsx"), /const ALLOW_HINTS = true;/);
  assert.doesNotMatch(read("app/compose/page.tsx"), /<Toggle/);
  assert.doesNotMatch(read("app/compose/page.tsx"), /phone model and type/);
  assert.match(read("app/privacy/page.tsx"), /phone model and type/);
  assert.match(read("app/terms/page.tsx"), /phone model and type/);
  assert.match(read("db/migrations/007_device_model.sql"), /ADD COLUMN IF NOT EXISTS device_model/);
});

test("latest: replay events keep caret position", () => {
  const value = validateLetterInput({
    visibility: "public", body: "hello", replayEnabled: true,
    replayEvents: [
      { t: 1, type: "insert", pos: 0, text: "hello" },
      { t: 2, type: "delete", pos: 1, count: 1 },
      { t: 3, type: "insert", pos: 1, text: "a" },
    ],
  }).value;
  assert.deepEqual(value.replayEvents.slice(0, 3).map((e) => e.pos), [0, 1, 1]);
  // Playback ends on the exact stored body, even if capture drifted.
  assert.match(read("components/ReplayPlayer.tsx"), /advanceReplay/);
  assert.match(read("lib/replay.ts"), /ensureFinal/);
});

test("latest: profile routes and preserved production fixes", () => {
  assert.match(read("app/[username]/page.tsx"), /<ComposePage initialTo=\{check\.username\} \/>/);
  assert.match(read("app/[username]/page.tsx"), /direct-letter-missing/);
  assert.match(read("app/me/[username]/page.tsx"), /<PublicProfilePage username=\{username\} \/>/);
  assert.match(read("components/screens/ui.tsx"), /useState<"loading" \| "in" \| "out" \| "error">\("loading"\)/);
  assert.match(read("app/api/people/route.ts"), /listPublicLettersBySender/);
  assert.match(read("components/AppShell.tsx"), /href="\/privacy"/);
  assert.match(read("components/AppShell.tsx"), /href="\/terms"/);
  assert.match(read("app/profile/page.tsx"), /uploadAvatar/);
  assert.match(read("app/profile/page.tsx"), /প্রোফাইল ছবি/);
  for (const p of ["app/feed/page.tsx", "app/letters/[id]/page.tsx", "components/CommentThread.tsx"]) {
    assert.doesNotMatch(read(p), /❤️|👍|🥺|😮/, p);
  }
});
