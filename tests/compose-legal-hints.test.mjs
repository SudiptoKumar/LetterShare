import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const compose = read("app/compose/page.tsx");
const privacy = read("app/privacy/page.tsx");
const terms = read("app/terms/page.tsx");

const deviceBn = "সব চিঠিতেই প্রাপক অ্যাকাউন্ট খোলার প্রথম ৩০ দিন ফ্রি আনলিমিটেড, পরে ১ ক্রেডিটে ফোনের মডেল ও ধরন (Android/iPhone), WiFi বা মোবাইল ডেটা, ব্রাউজারের নাম (Chrome/Safari/Opera ইত্যাদি) বা অ্যাপের নাম (WhatsApp/Facebook/Instagram/Messenger/Threads/X/Reddit/TikTok/Snapchat/LinkedIn/Pinterest/YouTube/Discord/Telegram), পাঠানোর সময়, ব্যাটারি, ডার্ক/লাইট মোড, লিখতে কত সময় ও কতবার মুছেছেন, আর জেলা, শহর, পোস্টকোড, অঞ্চল, দেশ, ISP, সংস্থা জানতে পারবেন।";
const deviceEn = "On every letter the receiver may unlock free and unlimited during their first 30 days, then with 1 credit: phone model and type (Android/iPhone), WiFi or mobile data, browser name (Chrome/Safari/Opera etc.) or app name (WhatsApp/Facebook/Instagram/Messenger/Threads/X/Reddit/TikTok/Snapchat/LinkedIn/Pinterest/YouTube/Discord/Telegram), sent time, battery, dark/light mode, writing time and erases, plus district, city, postcode, region, country, ISP, organisation.";
const replayBn = "প্রাপক লেখাটি তৈরি হতে দেখতে পারবেন।";
const replayEn = "The recipient can watch the letter being created.";

test("compose has no toggles: hints and replay always on for everyone", () => {
  assert.doesNotMatch(compose, /<Toggle/);
  assert.doesNotMatch(compose, /ডিভাইস ইঙ্গিত|Device hints|লেখার রিপ্লে|Writing replay/);
  assert.match(compose, /const ALLOW_HINTS = true;/);
  assert.match(compose, /const REPLAY_ON = true;/);
  assert.match(compose, /const IDENTITY = "anonymous" as const;/);
  assert.match(compose, /const REPLY_ALLOWED = true;/);
  assert.doesNotMatch(compose, new RegExp(deviceBn.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.doesNotMatch(compose, /On every letter the receiver may unlock/);
  assert.doesNotMatch(compose, new RegExp(replayBn.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.doesNotMatch(compose, /The recipient can watch the letter being created/);
});

test("terms and privacy carry the moved exact explanations", () => {
  for (const page of [privacy, terms]) {
    assert.ok(page.includes(deviceBn));
    assert.ok(page.includes(deviceEn));
    assert.ok(page.includes(replayBn));
    assert.ok(page.includes(replayEn));
    for (const app of ["WhatsApp", "Facebook", "Instagram", "Messenger", "Threads", "X", "Reddit", "TikTok", "Snapchat", "LinkedIn", "Pinterest", "YouTube", "Discord", "Telegram"]) {
      assert.ok(page.includes(app), app);
    }
  }
});
