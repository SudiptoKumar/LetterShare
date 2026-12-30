import { test } from "node:test";
import assert from "node:assert/strict";
import {
  profileShareDescription,
  profileShareTitle,
  shareMessage,
  shareUrls,
  singleLineShareText,
} from "../lib/share.ts";

test("profile title shows username once", () => {
  assert.equal(profileShareTitle("Sudipto Kumar", "sudipto"), "Sudipto Kumar");
  assert.equal(profileShareTitle(null, "sudipto"), "@sudipto");
  assert.equal(profileShareTitle("@sudipto", "sudipto"), "@sudipto");
  assert.equal(profileShareTitle("sudipto", "sudipto"), "@sudipto");
  assert.equal(profileShareTitle("", "@sudipto"), "@sudipto");
});

test("profile description is one Bangla line, no English repeat", () => {
  const description = profileShareDescription();
  assert.equal(description, "আমাকে বেনামী চিঠি লিখুন।");
  assert.doesNotMatch(description, /Write me|anonymous letter/);
});

test("story share message is one line plus link only", () => {
  const message = shareMessage(
    "@sudipto (@sudipto)",
    "আমাকে বেনামী চিঠি লিখুন\nআমাকে বেনামী চিঠি লিখুন",
    "https://shareletter.vercel.app/sudipto",
  );
  // Whitespace collapses to one line; title never enters the message.
  assert.equal(singleLineShareText("a\n  b"), "a b");
  assert.doesNotMatch(message, /@sudipto \(@sudipto\)/);
  assert.equal(message.split("\n").length, 2);
  assert.ok(message.endsWith("https://shareletter.vercel.app/sudipto"));
});

test("channel urls carry one text line, not title plus text", () => {
  const urls = shareUrls(
    "Sudipto Kumar",
    "আমাকে বেনামী চিঠি লিখুন",
    "https://shareletter.vercel.app/sudipto",
  );
  const whatsapp = decodeURIComponent(new URL(urls.whatsapp).searchParams.get("text"));
  assert.equal(whatsapp, "আমাকে বেনামী চিঠি লিখুন\nhttps://shareletter.vercel.app/sudipto");
  const telegram = decodeURIComponent(new URL(urls.telegram).searchParams.get("text"));
  assert.equal(telegram, "আমাকে বেনামী চিঠি লিখুন");
  const facebook = decodeURIComponent(new URL(urls.facebook).searchParams.get("quote"));
  assert.equal(facebook, "আমাকে বেনামী চিঠি লিখুন");
  const x = decodeURIComponent(new URL(urls.x).searchParams.get("text"));
  assert.equal(x, "আমাকে বেনামী চিঠি লিখুন");
});
