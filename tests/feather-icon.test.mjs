import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const icon = readFileSync(new URL("../components/FeatherIcon.tsx", import.meta.url), "utf8");
const shell = readFileSync(new URL("../components/AppShell.tsx", import.meta.url), "utf8");

test("feather designs 2 primary and 4 secondary with currentColor fill", () => {
  assert.match(icon, /quill-ornate-scroll/);
  assert.match(icon, /quill-outline/);
  assert.match(icon, /viewBox="0 0 500 500"/);
  assert.match(icon, /fill="currentColor"/);
  assert.match(icon, /fillRule="evenodd"/);
  assert.doesNotMatch(icon, /M20\.4 3\.6/);
  assert.match(shell, /SecondaryFeatherIcon/);
});
