import test from "node:test";
import assert from "node:assert/strict";
import { normalizeDeviceModel } from "../lib/device-models.ts";
import { marketingNameFromDataset, resolveDeviceModelName } from "../lib/device-model-lookup.ts";
test("M2012K11AG shows POCO F3 not code", async () => {
  assert.equal(normalizeDeviceModel("M2012K11AG"), "POCO F3");
  assert.equal(await resolveDeviceModelName("M2012K11AG"), "POCO F3");
});
test("dataset conversion and unknown fallback", async () => {
  assert.equal(marketingNameFromDataset({ "ABC123": { brand: "Acme", name: "Phone One" } }, "abc123"), "Acme Phone One");
  const fetchFn = async () => ({ ok: true, json: async () => ({ "XYZ9": { brand: "Acme", name: "Phone Nine" } }) });
  assert.equal(await resolveDeviceModelName("XYZ9", fetchFn), "Acme Phone Nine");
  assert.equal(await resolveDeviceModelName("UNKNOWN9", fetchFn), "UNKNOWN9");
});

test("UA parsing captures real model, reduced UA stays honest", () => {
  assert.equal(normalizeDeviceModel(null, "Mozilla/5.0 (Linux; Android 13; M2012K11AG Build/TKQ1) Mobile Safari"), "POCO F3");
  assert.equal(normalizeDeviceModel(null, "Mozilla/5.0 (Linux; Android 14; Pixel 8 Pro) Mobile Safari"), "Pixel 8 Pro");
  assert.equal(normalizeDeviceModel(null, "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit Mobile Safari"), null);
  assert.equal(normalizeDeviceModel("SM-S928B"), "Samsung Galaxy S24 Ultra");
});
