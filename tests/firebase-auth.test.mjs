import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, createSign } from "node:crypto";
import {
  clearJwksCache, decideFirebaseMapping, validateFirebaseClaims,
  verifyFirebaseIdToken,
} from "../lib/firebase-token.ts";

// Mock Firebase ID tokens: a local RSA key stands in for Google's
// securetoken signing key, served through the injected JWKS fetcher.
const PROJECT = "letter-share-test";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "test-key-1", alg: "RS256", use: "sig" };
const fetcher = async () => ({ keys: [jwk], maxAgeSeconds: 3600 });

const now = Math.floor(Date.now() / 1000);
const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");

function signToken(payload, { kid = "test-key-1", key = privateKey } = {}) {
  const header = b64({ alg: "RS256", kid, typ: "JWT" });
  const body = b64(payload);
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${body}`);
  const signature = signer.sign(key).toString("base64url");
  return `${header}.${body}.${signature}`;
}

function claims(overrides = {}) {
  return {
    aud: PROJECT,
    iss: `https://securetoken.google.com/${PROJECT}`,
    sub: "firebase-uid-123",
    email: "Person@Example.com",
    email_verified: true,
    name: "Test Person",
    iat: now - 60,
    auth_time: now - 60,
    exp: now + 3600,
    firebase: { sign_in_provider: "google.com" },
    ...overrides,
  };
}

test("valid mock token verifies and normalises claims", async () => {
  clearJwksCache();
  const result = await verifyFirebaseIdToken(signToken(claims()), { projectId: PROJECT, fetcher, nowSeconds: now });
  assert.equal(result.sub, "firebase-uid-123");
  assert.equal(result.email, "person@example.com");
  assert.equal(result.emailVerified, true);
  assert.equal(result.provider, "google.com");
});

test("wrong audience and issuer are rejected", async () => {
  clearJwksCache();
  await assert.rejects(
    verifyFirebaseIdToken(signToken(claims({ aud: "other-app" })), { projectId: PROJECT, fetcher, nowSeconds: now }),
    (err) => err.code === "wrong_audience");
  await assert.rejects(
    verifyFirebaseIdToken(signToken(claims({ iss: "https://securetoken.google.com/other" })), { projectId: PROJECT, fetcher, nowSeconds: now }),
    (err) => err.code === "wrong_issuer");
});

test("expired token and tampered signature are rejected", async () => {
  clearJwksCache();
  await assert.rejects(
    verifyFirebaseIdToken(signToken(claims({ exp: now - 3600 })), { projectId: PROJECT, fetcher, nowSeconds: now }),
    (err) => err.code === "token_expired");
  const good = signToken(claims());
  const [h, , sig] = good.split(".");
  const tampered = `${h}.${b64(claims({ sub: "attacker" }))}.${sig}`;
  await assert.rejects(
    verifyFirebaseIdToken(tampered, { projectId: PROJECT, fetcher, nowSeconds: now }),
    (err) => err.code === "bad_signature");
  const other = generateKeyPairSync("rsa", { modulusLength: 2048 });
  await assert.rejects(
    verifyFirebaseIdToken(signToken(claims(), { key: other.privateKey }), { projectId: PROJECT, fetcher, nowSeconds: now }),
    (err) => err.code === "bad_signature");
  await assert.rejects(
    verifyFirebaseIdToken(signToken(claims(), { kid: "unknown" }), { projectId: PROJECT, fetcher, nowSeconds: now }),
    (err) => err.code === "unknown_key");
  await assert.rejects(
    verifyFirebaseIdToken("not-a-token", { projectId: PROJECT, fetcher, nowSeconds: now }),
    (err) => err.code === "malformed_token");
});

test("claim validation needs sub and email", () => {
  assert.throws(() => validateFirebaseClaims(claims({ sub: "" }), PROJECT, now),
    (err) => err.code === "missing_subject");
  assert.throws(() => validateFirebaseClaims(claims({ email: "" }), PROJECT, now),
    (err) => err.code === "missing_email");
});

const verified = {
  sub: "uid-1", email: "a@example.com", emailVerified: true, name: null,
  picture: null, provider: "password", authTime: now, issuedAt: now, expiresAt: now + 3600,
};

test("mapping: known uid signs in, new identity claims username", () => {
  assert.deepEqual(
    decideFirebaseMapping({ claims: verified, byUid: { id: "u1", email: "a@example.com", firebaseUid: "uid-1" }, byEmail: null }),
    { action: "signin", userId: "u1" });
  assert.deepEqual(
    decideFirebaseMapping({ claims: verified, byUid: null, byEmail: null }),
    { action: "needs-username" });
});

test("mapping: verified same-email legacy account links, unverified never does", () => {
  const legacy = { id: "u2", email: "a@example.com", firebaseUid: null };
  assert.deepEqual(
    decideFirebaseMapping({ claims: verified, byUid: null, byEmail: legacy }),
    { action: "link", userId: "u2" });
  const unverified = { ...verified, emailVerified: false };
  const rejected = decideFirebaseMapping({ claims: unverified, byUid: null, byEmail: legacy });
  assert.equal(rejected.action, "reject");
  assert.equal(rejected.code, "email_unverified");
  // Even a known uid gets no session until the email is verified.
  assert.equal(
    decideFirebaseMapping({ claims: unverified, byUid: { id: "u1", email: "a@example.com", firebaseUid: "uid-1" }, byEmail: null }).action,
    "reject");
});

test("mapping: email linked to a different uid is refused", () => {
  const decision = decideFirebaseMapping({
    claims: verified, byUid: null,
    byEmail: { id: "u3", email: "a@example.com", firebaseUid: "someone-else" },
  });
  assert.equal(decision.action, "reject");
  assert.equal(decision.code, "email_linked_elsewhere");
});
