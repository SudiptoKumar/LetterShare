"use client";
import { use } from "react";
import Link from "next/link";
import ComposePage from "@/app/compose/page";
import { useLang } from "@/lib/i18n";
import { btn, narrow, L, Empty } from "@/components/screens/ui";

const RESERVED = new Set(["admin","api","app","help","support","lettershare","letter-share","mailbox","inbox","sent","drafts","write","compose","people","messages","notifications","settings","login","signin","register","share","letter","letters","feed","profile","public","about","privacy","terms","safety"]);

/**
 * A shared /username link is the direct writing address. Public identity pages
 * live at /me/username. AvatarDisplay remains part of the profile route there.
 */
export default function DirectLetterPage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = use(params);
  const { lang } = useLang();
  if (RESERVED.has(username.toLowerCase())) {
    return (
      <main style={narrow}>
        <Empty title={L(lang, "এই নামটি সংরক্ষিত", "This name is reserved")}
          body={L(lang, "এটি Letter Share-এর নিজের পাতার নাম, কারো ডাকবাক্স নয়।", "This is one of Letter Share's own page names, not a person's mailbox.")}
          action={<Link style={btn} href="/people">{L(lang, "মানুষ খুঁজুন", "Find people")}</Link>} />
      </main>
    );
  }
  return <ComposePage initialTo={username} />;
}
