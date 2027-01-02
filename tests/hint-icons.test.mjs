import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../components/HintCard.tsx", import.meta.url), "utf8");

test("hint card uses a suitable unique icon for every row", () => {
  const expected = {
    "ডিভাইস": "Smartphone",
    "ফোন": "Phone",
    "পাঠানো": "CalendarClock",
    "ব্যাটারি": "BatteryMedium",
    "স্ক্রিন": "Contrast",
    "লেখা": "PenLine",
    "নেটওয়ার্ক": "Wifi",
    "ISP": "Network",
    "সংস্থা": "Building2",
    "এলাকা": "MapPin",
  };
  for (const [label, icon] of Object.entries(expected)) {
    const at = src.indexOf(label === "ISP" ? 'label="ISP"' : `label={L("${label}"`);
    assert.ok(at > 0, `missing ${label}`);
    assert.ok(src.slice(Math.max(0, at - 220), at).includes(`<${icon} `), `${label} must use ${icon}`);
  }
  assert.match(src, /batteryCharging \? <BatteryCharging/);
  // Opened-from row is ব্রাউজার/Browser + exact browser name, or
  // অ্যাপ/App + exact app name. The old খুলেছেন label is gone.
  assert.ok(!src.includes("খুলেছেন") && !src.includes("Opened from"));
  assert.match(src, /openedIsApp \? L\("অ্যাপ", "App"\) : L\("ব্রাউজার", "Browser"\)/);
  assert.match(src, /openedIsApp \? <AppWindow /);
  assert.match(src, /: <Globe /);
  for (const name of ['chrome: "Chrome"', 'safari: "Safari"', 'opera: "Opera"', 'whatsapp: "WhatsApp"', 'facebook: "Facebook"', 'telegram: "Telegram"'])
    assert.ok(src.includes(name), `missing ${name}`);
  const rowIcons = [...src.matchAll(/<HintRow icon=\{([^}]*)\}/g)].map((m) => m[1]);
  assert.equal(rowIcons.length, 11);
  for (const repeated of ["Smartphone", "Wifi", "History"]) {
    assert.ok(rowIcons.filter((x) => x.includes(`<${repeated} `)).length <= 1, `${repeated} repeated in hint rows`);
  }
});

test("hint card heading, badge, reveal and history icons are not repeated", () => {
  for (const icon of ["Sparkles", "Coins", "Eye", "History", "Play", "Lock"]) {
    assert.equal([...src.matchAll(new RegExp(`<${icon} `, "g"))].length, 1, `${icon} must appear once`);
  }
});

test("ISP, organisation and area values start from the left", () => {
  assert.match(src, /label="ISP" align="left"/);
  assert.match(src, /Organisation"\)\} align="left"/);
  assert.match(src, /Area"\)\} align="left"/);
  assert.match(src, /textAlign: align/);
});

test("no lucide icon is repeated within any screen or component file", async () => {
  const { readdirSync } = await import("node:fs");
  const walk = (d) => readdirSync(new URL(`../${d}`, import.meta.url), { withFileTypes: true })
    .flatMap((e) => e.isDirectory() ? walk(`${d}/${e.name}`) : e.name.endsWith(".tsx") ? [`${d}/${e.name}`] : []);
  for (const file of [...walk("app"), ...walk("components")]) {
    const text = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    const imp = text.match(/import \{([^}]+)\} from "lucide-react"/);
    if (!imp) continue;
    for (const name of imp[1].split(",").map((x) => x.trim().split(" as ").pop()).filter(Boolean)) {
      const uses = [...text.matchAll(new RegExp(`<${name}\\b`, "g"))].length;
      assert.ok(uses <= 1, `${file} repeats lucide icon ${name} ${uses} times`);
    }
  }
});
