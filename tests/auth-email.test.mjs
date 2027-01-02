import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import {
  authEmailConfigured, buildMimeMessage, buildServiceAccountJwt,
  parseServiceAccount, renderAuthEmail, rewriteActionLink,
  sendCustomAuthEmail,
} from "../lib/auth-email.ts";

const LINK = "https://lettershare.vercel.app/auth/action?mode=verifyEmail&oobCode=abc123&lang=bn";

test("render: Bangla verify letter matches website theme", () => {
  const { subject, html, text } = renderAuthEmail({
    kind: "verify", lang: "bn", link: LINK, name: "Sudipto Kumar",
    origin: "https://lettershare.vercel.app",
  });
  assert.match(subject, /যাচাই/);
  assert.match(html, /#FFF8E9/); // cream canvas
  assert.match(html, /#FFFCF2/); // paper card
  assert.match(html, /#A5232C/); // red button / Alpana
  assert.match(html, /#5C2418/); // deep terracotta jamdani footer
  assert.doesNotMatch(html, /#355743/i); // no Christmas red-green pairing
  assert.match(html, /email\/stamp-postmark\.png/); // supplied logo stamp + postmark
  assert.match(html, /email\/alpana-corner\.png/);
  assert.match(html, /email\/border-7\.png/);
  assert.match(html, /email\/border-1\.png/);
  assert.doesNotMatch(html, /9670|alpana-border/);
  assert.match(html, /email\/nakshi-stitch\.png/);
  assert.match(html, /email\/jamdani-footer\.png/);
  assert.match(html, /email\/wax-seal\.png/);
  assert.match(html, /email\/paper-texture\.png/);
  assert.match(html, /Galada/); // handwriting greeting
  assert.match(html, /color-scheme" content="light"/); // dark-mode safe
  assert.doesNotMatch(html, /<svg/); // Gmail strips SVG, motifs are PNG
  assert.match(html, /হৃদয়ের ডাকঘর/);
  assert.match(html, /শাপলা ১০/); // postcard stamp box
  assert.match(html, /দূরত্ব থাকুক, অনুভূতি নয়।/);
  assert.match(html, /প্রিয় Sudipto,/);
  assert.ok(html.includes(`href="${LINK.replace(/&/g, "&amp;")}"`));
  assert.doesNotMatch(html, /→|&rarr;/); // button has no arrow
  assert.match(text, /দূরত্ব থাকুক, অনুভূতি নয়।/);
});

test("render: English reset and email-link letters", () => {
  const reset = renderAuthEmail({ kind: "reset", lang: "en", link: LINK });
  assert.match(reset.subject, /Reset/);
  assert.match(reset.html, /Set a new password/);
  const link = renderAuthEmail({ kind: "email-link", lang: "en", link: LINK });
  assert.match(link.html, />Sign in</);
  const bnLink = renderAuthEmail({ kind: "email-link", lang: "bn", link: LINK });
  assert.match(bnLink.html, /সাইন ইন করুন/);
  for (const kind of ["verify", "reset", "email-link"]) {
    for (const lang of ["bn", "en"]) {
      const { html } = renderAuthEmail({ kind, lang, link: LINK });
      assert.match(html, /alpana-corner-bl\.png/);
      assert.match(html, /jamdani-footer\.png/);
      assert.match(html, /role="presentation"/);
    }
  }
});

test("render: name is escaped", () => {
  const { html } = renderAuthEmail({
    kind: "verify", lang: "en", link: LINK, name: "<script>x</script>",
  });
  assert.doesNotMatch(html, /<script>/);
});

test("rewrite: Firebase link becomes our /auth/action letter page", () => {
  const firebase =
    "https://letter-share.firebaseapp.com/__/auth/action?apiKey=KEY&mode=verifyEmail&oobCode=CODE123&continueUrl=https%3A%2F%2Flettershare.vercel.app%2Fauth%2Faction&lang=bn";
  const out = new URL(rewriteActionLink(firebase, "https://lettershare.vercel.app"));
  assert.equal(out.origin + out.pathname, "https://lettershare.vercel.app/auth/action");
  assert.equal(out.searchParams.get("mode"), "verifyEmail");
  assert.equal(out.searchParams.get("oobCode"), "CODE123");
  assert.equal(out.searchParams.get("lang"), "bn");
  assert.equal(rewriteActionLink("not a url"), "not a url");
  assert.equal(
    rewriteActionLink("https://x.example/__/auth/action?mode=verifyEmail"),
    "https://x.example/__/auth/action?mode=verifyEmail",
  );
});

test("service account: raw and base64 JSON parse, JWT signs", () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const sa = {
    client_email: "svc@example.iam.gserviceaccount.com",
    private_key: privateKey.export({ type: "pkcs8", format: "pem" }),
    project_id: "letter-share",
  };
  assert.equal(parseServiceAccount(JSON.stringify(sa)).project_id, "letter-share");
  assert.equal(
    parseServiceAccount(Buffer.from(JSON.stringify(sa)).toString("base64")).client_email,
    sa.client_email,
  );
  assert.equal(parseServiceAccount("nope"), null);
  assert.equal(parseServiceAccount(undefined), null);
  const jwt = buildServiceAccountJwt(sa, 1_700_000_000);
  assert.equal(jwt.split(".").length, 3);
});

test("mime: multipart with encoded Bangla subject", () => {
  const rendered = renderAuthEmail({ kind: "verify", lang: "bn", link: LINK });
  const mime = buildMimeMessage({
    from: "sender@example.com", to: "reader@example.com", ...rendered,
  });
  assert.match(mime, /From: Letter Share <sender@example\.com>/);
  assert.match(mime, /Subject: =\?UTF-8\?B\?/);
  assert.match(mime, /multipart\/alternative/);
});

test("fallback: unconfigured env reports fallback, sends nothing", async () => {
  assert.equal(authEmailConfigured({}), false);
  let smtpCalled = false;
  const result = await sendCustomAuthEmail({
    kind: "verify", email: "reader@example.com", lang: "bn", env: {},
    smtpSend: async () => { smtpCalled = true; },
  });
  assert.deepEqual(result.sent, false);
  assert.equal(result.via, "fallback");
  assert.match(result.reason, /NEXT_PUBLIC_FIREBASE_API_KEY/);
  assert.equal(smtpCalled, false);
});

test("custom: configured env generates link, rewrites, sends themed mail", async () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const env = {
    FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({
      client_email: "svc@example.iam.gserviceaccount.com",
      private_key: privateKey.export({ type: "pkcs8", format: "pem" }),
      project_id: "letter-share",
    }),
    SMTP_USER: "sender@example.com",
    SMTP_APP_PASSWORD: "app-password",
    NEXT_PUBLIC_SITE_URL: "https://lettershare.vercel.app",
  };
  const calls = [];
  const fetchFn = async (url, init) => {
    calls.push({ url: String(url), body: String(init?.body ?? "") });
    if (String(url).includes("oauth2.googleapis.com"))
      return { ok: true, status: 200, json: async () => ({ access_token: "tok" }) };
    return {
      ok: true, status: 200,
      json: async () => ({
        oobLink: "https://letter-share.firebaseapp.com/__/auth/action?apiKey=K&mode=resetPassword&oobCode=XYZ&lang=bn",
      }),
    };
  };
  let sentMime = "";
  const result = await sendCustomAuthEmail({
    kind: "reset", email: "reader@example.com", lang: "bn", env, fetchFn,
    smtpSend: async ({ mime }) => { sentMime = mime; },
  });
  assert.deepEqual(result, { sent: true, via: "custom" });
  assert.match(calls[1].url, /identitytoolkit\.googleapis\.com\/v1\/projects\/letter-share\/accounts:sendOobCode/);
  assert.match(calls[1].body, /PASSWORD_RESET/);
  assert.match(calls[1].body, /returnOobLink/);
  const decoded = Buffer.from(
    sentMime.split("Content-Transfer-Encoding: base64")[2].split("--")[0].replace(/\s/g, ""),
    "base64",
  ).toString("utf8");
  assert.match(decoded, /lettershare\.vercel\.app\/auth\/action\?mode=resetPassword/);
  assert.match(decoded, /হৃদয়ের ডাকঘর/);
});

test("fallback: identity toolkit failure reports fallback", async () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const env = {
    FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({
      client_email: "svc@example.iam.gserviceaccount.com",
      private_key: privateKey.export({ type: "pkcs8", format: "pem" }),
      project_id: "letter-share",
    }),
    SMTP_USER: "sender@example.com",
    SMTP_APP_PASSWORD: "app-password",
  };
  const result = await sendCustomAuthEmail({
    kind: "verify", email: "reader@example.com", lang: "en", env,
    fetchFn: async () => ({ ok: false, status: 400, json: async () => ({}) }),
    smtpSend: async () => { throw new Error("must not send"); },
  });
  assert.equal(result.sent, false);
  assert.equal(result.via, "fallback");
});

test("custom: API key + SMTP only, no service account, all three kinds", async () => {
  const env = {
    NEXT_PUBLIC_FIREBASE_API_KEY: "public-web-key",
    SMTP_USER: "sender@example.com",
    SMTP_APP_PASSWORD: "app-password",
    NEXT_PUBLIC_SITE_URL: "https://lettershare.vercel.app",
  };
  assert.equal(authEmailConfigured(env), true);
  for (const [kind, requestType, mode] of [
    ["verify", "VERIFY_EMAIL", "verifyEmail"],
    ["reset", "PASSWORD_RESET", "resetPassword"],
    ["email-link", "EMAIL_SIGNIN", "signIn"],
  ]) {
    const calls = [];
    const fetchFn = async (url, init) => {
      calls.push({ url: String(url), body: JSON.parse(String(init.body)) });
      return {
        ok: true, status: 200,
        json: async () => ({
          oobLink: `https://letter-share.firebaseapp.com/__/auth/action?apiKey=<redacted>&mode=${mode}&oobCode=CODE&lang=bn`,
        }),
      };
    };
    let sentTo = "";
    const result = await sendCustomAuthEmail({
      kind, email: "reader@example.com", lang: "bn", env, fetchFn,
      idToken: kind === "verify" ? "user-id-token" : undefined,
      smtpSend: async ({ to }) => { sentTo = to; },
    });
    assert.deepEqual(result, { sent: true, via: "custom" });
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /identitytoolkit\.googleapis\.com\/v1\/accounts:sendOobCode\?key=public-web-key/);
    assert.equal(calls[0].body.requestType, requestType);
    assert.equal(calls[0].body.returnOobLink, true);
    assert.equal(calls[0].body.email, "reader@example.com");
    if (kind === "verify") assert.equal(calls[0].body.idToken, "user-id-token");
    else assert.equal("idToken" in calls[0].body, false);
    assert.equal(sentTo, "reader@example.com");
  }
});

test("fallback: API key refused and no service account reports fallback", async () => {
  const env = {
    NEXT_PUBLIC_FIREBASE_API_KEY: "public-web-key",
    SMTP_USER: "sender@example.com",
    SMTP_APP_PASSWORD: "app-password",
  };
  const result = await sendCustomAuthEmail({
    kind: "reset", email: "reader@example.com", lang: "en", env,
    fetchFn: async () => ({
      ok: false, status: 403,
      json: async () => ({ error: { message: "PERMISSION_DENIED" } }),
    }),
    smtpSend: async () => { throw new Error("must not send"); },
  });
  assert.equal(result.sent, false);
  assert.equal(result.via, "fallback");
  assert.match(result.reason, /403.*PERMISSION_DENIED/);
});

test("custom: API key refused, service account fallback still works", async () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const env = {
    NEXT_PUBLIC_FIREBASE_API_KEY: "public-web-key",
    FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({
      client_email: "svc@example.iam.gserviceaccount.com",
      private_key: privateKey.export({ type: "pkcs8", format: "pem" }),
      project_id: "letter-share",
    }),
    SMTP_USER: "sender@example.com",
    SMTP_APP_PASSWORD: "app-password",
  };
  const urls = [];
  const fetchFn = async (url) => {
    urls.push(String(url));
    if (String(url).includes("key=public-web-key"))
      return { ok: false, status: 403, json: async () => ({ error: { message: "PERMISSION_DENIED" } }) };
    if (String(url).includes("oauth2.googleapis.com"))
      return { ok: true, status: 200, json: async () => ({ access_token: "tok" }) };
    return {
      ok: true, status: 200,
      json: async () => ({
        oobLink: "https://letter-share.firebaseapp.com/__/auth/action?mode=resetPassword&oobCode=XYZ&lang=en",
      }),
    };
  };
  const result = await sendCustomAuthEmail({
    kind: "reset", email: "reader@example.com", lang: "en", env, fetchFn,
    smtpSend: async () => {},
  });
  assert.deepEqual(result, { sent: true, via: "custom" });
  assert.equal(urls.length, 3);
});
