import test from "node:test";
import assert from "node:assert/strict";
import { CANONICAL_SITE_URL, canonicalOrigin, canonicalUrl, siteOrigin } from "../lib/site.ts";

test("canonical site url default and env", () => {
  assert.equal(CANONICAL_SITE_URL, "https://lettershare.vercel.app");
  assert.equal(siteOrigin({ NEXT_PUBLIC_SITE_URL: "https://lettershare.vercel.app/" }), CANONICAL_SITE_URL);
  assert.equal(siteOrigin({ NEXT_PUBLIC_APP_URL: "http://localhost:3000" }), "http://localhost:3000");
});

test("legacy domain shares canonical, localhost kept", () => {
  assert.equal(canonicalOrigin("https://shareletter.vercel.app"), CANONICAL_SITE_URL);
  assert.equal(canonicalUrl("/sudipto", "https://shareletter.vercel.app"), "https://lettershare.vercel.app/sudipto");
  assert.equal(canonicalOrigin("http://localhost:3000"), "http://localhost:3000");
});
