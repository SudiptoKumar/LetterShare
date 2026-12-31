"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import ComposePage from "@/app/compose/page";
import { useLang } from "@/lib/i18n";
import { api, btn, btnGhost, narrow, L, Empty, ErrorBox, Loading } from "@/components/screens/ui";

const RESERVED = new Set(["admin","api","app","help","support","lettershare","letter-share","mailbox","inbox","sent","drafts","write","compose","people","messages","notifications","settings","login","signin","register","share","letter","letters","feed","profile","public","about","privacy","terms","safety"]);

type CheckState =
  | { status: "checking" }
  | { status: "exists"; username: string }
  | { status: "missing" }
  | { status: "error"; message: string };

/**
 * A shared /username link is the direct writing address. Public identity pages
 * live at /me/username. AvatarDisplay remains part of the profile route there.
 *
 * The mailbox is verified first (GET /api/people?username=, which also
 * resolves a previous username to the current one). Compose is only shown
 * for a mailbox that exists, so a mistyped or invented link can never
 * collect a letter addressed to nobody.
 */
export default function DirectLetterPage({ params }: { params: Promise<{ username: string }> }) {
  const { username: rawUsername } = use(params);
  const { lang } = useLang();
  let decoded = rawUsername;
  try { decoded = decodeURIComponent(rawUsername); } catch { /* malformed % escape: check the raw name, it will not match anyone */ }
  const username = decoded.trim().replace(/^@/, "");
  const reserved = RESERVED.has(username.toLowerCase());
  const [check, setCheck] = useState<CheckState>({ status: "checking" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (reserved || !username) return;
    let live = true;
    setCheck({ status: "checking" });
    api(`/api/people?username=${encodeURIComponent(username)}`)
      .then((d) => {
        if (!live) return;
        const current = d?.redirectTo || d?.profile?.username;
        if (current) setCheck({ status: "exists", username: String(current) });
        else setCheck({ status: "missing" });
      })
      .catch((e: any) => {
        if (!live) return;
        if (e?.status === 404) setCheck({ status: "missing" });
        else setCheck({ status: "error", message: e?.message || "" });
      });
    return () => { live = false; };
  }, [username, reserved, attempt]);

  if (reserved) {
    return (
      <main style={narrow}>
        <Empty title={L(lang, "এই নামটি সংরক্ষিত", "This name is reserved")}
          body={L(lang, "এটি Letter Share-এর নিজের পাতার নাম, কারো ডাকবাক্স নয়।", "This is one of Letter Share's own page names, not a person's mailbox.")}
          action={<Link style={btn} href="/people">{L(lang, "মানুষ খুঁজুন", "Find people")}</Link>} />
      </main>
    );
  }

  if (check.status === "checking") {
    return (
      <main style={narrow} className="direct-letter-checking">
        <Loading text={L(lang, `@${username} ডাকবাক্সটি খুঁজছি…`, `Looking up @${username}…`)} />
      </main>
    );
  }

  if (check.status === "error") {
    return (
      <main style={narrow} className="direct-letter-error">
        <ErrorBox
          message={check.message || L(lang, "এই ডাকবাক্সটি এখন যাচাই করা যাচ্ছে না। আবার চেষ্টা করুন।", "We could not check this mailbox right now. Please try again.")}
          onRetry={() => setAttempt((n) => n + 1)} />
      </main>
    );
  }

  if (check.status === "missing") {
    return (
      <main style={narrow} className="direct-letter-missing">
        <div role="alert">
          <Empty
            title={L(lang, `@${username} নামে কোনো ডাকবাক্স নেই`, `No mailbox called @${username}`)}
            body={L(lang,
              "এই ব্যবহারকারীর নামে Letter Share-এ কেউ নেই, তাই এখানে চিঠি পাঠানো যাবে না। লিংকটির বানান দেখে নিন, অথবা মানুষ খুঁজে সঠিক নামটি বেছে নিন।",
              "Nobody on Letter Share has this username, so a letter cannot be sent here. Check the spelling of the link, or find the right person first.")}
            action={(
              <span className="direct-letter-missing-actions" style={{ display: "inline-flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
                <Link style={btn} href="/people">{L(lang, "মানুষ খুঁজুন", "Find people")}</Link>
                <Link style={btnGhost} href="/compose">{L(lang, "চিঠি লিখুন", "Write a letter")}</Link>
              </span>
            )} />
        </div>
      </main>
    );
  }

  return <ComposePage initialTo={check.username} />;
}
