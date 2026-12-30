import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("feed keeps old LetterShare social actions in Bengali paper skin", () => {
  const feed = read("app/feed/page.tsx");
  for (const text of [
    "feed-tabs", "following", "trending", "FollowButton", "feed-summary",
    "feed-reactions", "feed-skeleton", "timeAgo", "authorFollowing",
    "MessageCircle", "Share2", "Bookmark", "Eye",
  ]) assert.match(feed, new RegExp(text), text);
  for (const kind of ["love", "like", "sad", "wow"]) assert.match(feed, new RegExp(`kind: "${kind}"`));
  assert.match(feed, /desired = !mine\.includes\(kind\)/);
  assert.match(feed, /desired = !saved/);
});

test("feed API tabs are real: following filters, trending ranks real counts", () => {
  const api = read("app/api/letters/route.ts");
  assert.match(api, /listFollowingIds\(viewerId\)/);
  assert.match(api, /tab === "following"/);
  assert.match(api, /tab === "trending"/);
  assert.match(api, /reactionTotal \* 3 \+ b\.commentCount \* 2/);
  assert.match(api, /authorFollowing/);
  assert.match(api, /authorFollowers/);
  assert.doesNotMatch(api, /_authorId: authorId,\n    \};\n  \}\)\);\n  return json/);
});

test("letter page has social author bar and desired-state actions", () => {
  const page = read("app/letters/[id]/page.tsx");
  for (const text of ["social-letter-head", "FollowButton", "feed-summary", "feed-reactions", "letter-comments"]) {
    assert.match(page, new RegExp(text), text);
  }
  assert.match(page, /desired = !myReactions\.includes\(kind\)/);
  assert.match(page, /desired: !saved/);
  assert.match(page, /authorFollowing/);
});

test("comments show username and all four reactions with reply", () => {
  const thread = read("components/CommentThread.tsx");
  for (const kind of ["love", "like", "sad", "wow"]) assert.match(thread, new RegExp(`kind: "${kind}"`));
  assert.match(thread, /@\{c\.author\.username\}/);
  assert.match(thread, /Reply size=\{15\}/);
  assert.match(thread, /clientRequestId|requestIds/);
});
