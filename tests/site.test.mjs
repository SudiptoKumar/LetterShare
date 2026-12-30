import test from "node:test";
import assert from "node:assert/strict";
import { CANONICAL_SITE_URL, canonicalOrigin, canonicalUrl, siteOrigin } from "../lib/site.ts";

test("canonical site url is the only production domain", () => {
  assert.equal(CANONICAL_SITE_URL, "https://lettershare.vercel.app");
  assert.equal(siteOrigin({ NEXT_PUBLIC_SITE_URL: "https://lettershare.vercel.app/" }), CANONICAL_SITE_URL);
  assert.equal(siteOrigin({ NEXT_PUBLIC_SITE_URL: "https://example.com" }), CANONICAL_SITE_URL);
  assert.equal(siteOrigin({ NEXT_PUBLIC_SITE_URL: "http://localhost:3000" }), "http://localhost:3000");
});

test("public origins map to canonical, localhost kept", () => {
  assert.equal(canonicalOrigin("https://example.com"), CANONICAL_SITE_URL);
  assert.equal(canonicalUrl("/sudipto", "https://example.com"), "https://lettershare.vercel.app/sudipto");
  assert.equal(canonicalOrigin("http://localhost:3000"), "http://localhost:3000");
});
