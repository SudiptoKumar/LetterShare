"use client";
import React from "react";
import { useLang } from "@/lib/i18n";
import { narrow, h1, card, C, L } from "@/components/screens/ui";

export default function TermsPage() {
  const { lang } = useLang();
  const sections: [string, string][] = lang === "bn" ? [
    ["সেবার ব্যবহার", "Letter Share চিঠি লেখা ও পাওয়ার জন্য। অন্যের নাম ভান করা, হয়রানি, হুমকি, স্প্যাম বা অবৈধ বিষয়বস্তু পাঠানো নিষেধ।"],
    ["বেনামীত্বের সীমা", "বেনামী চিঠিতে প্রাপক প্রেরককে দেখতে পান না, কিন্তু অপব্যবহারের ক্ষেত্রে সার্ভিস প্রেরণের রেকর্ড পর্যালোচনা করতে এবং ব্যবস্থা নিতে পারে। বেনামী মানে দায়মুক্তি নয়।"],
    ["ডিভাইস ইঙ্গিত", "চালু থাকলে প্রাপক অ্যাকাউন্ট খোলার প্রথম ৩০ দিন ফ্রি আনলিমিটেড, পরে ১ ক্রেডিটে ফোনের মডেল ও ধরন (Android/iPhone), WiFi বা মোবাইল ডেটা, কোথা থেকে খুলেছেন (ব্রাউজার/WhatsApp/Facebook/Instagram/Messenger/Threads/X/Reddit/TikTok/Snapchat/LinkedIn/Pinterest/YouTube/Discord/Telegram), পাঠানোর সময়, ব্যাটারি, ডার্ক/লাইট মোড, লিখতে কত সময় ও কতবার মুছেছেন, আর জেলা, শহর, পোস্টকোড, অঞ্চল, দেশ, ISP, সংস্থা জানতে পারবেন।"],
    ["লেখার রিপ্লে", "প্রাপক লেখাটি তৈরি হতে দেখতে পারবেন।"],
    ["আপনার বিষয়বস্তু", "আপনার লেখা আপনারই থাকে। সেবা চালানোর জন্য প্রয়োজনীয় পরিমাণে তা সংরক্ষণ ও প্রদর্শনের অনুমতি আপনি দেন। পাবলিক চিঠি সবাই পড়তে পারেন।"],
    ["মডারেশন", "রিপোর্ট করা চিঠি পর্যালোচনা করে সরানো হতে পারে এবং অ্যাকাউন্ট সীমিত বা বন্ধ করা হতে পারে।"],
    ["বয়স ও নিরাপত্তা", "শিশুদের ক্ষতি করে এমন কোনো আচরণ সহ্য করা হবে না। সন্দেহজনক কিছু দেখলে রিপোর্ট করুন।"],
    ["সেবার পরিবর্তন", "সেবা যেমন আছে তেমনভাবে দেওয়া হয়; বৈশিষ্ট্য বদলাতে পারে। গুরুত্বপূর্ণ পরিবর্তন এই পাতায় জানানো হবে।"],
  ] : [
    ["Using the service", "Letter Share is for writing and receiving letters. Impersonation, harassment, threats, spam, and illegal content are not allowed."],
    ["Limits of anonymity", "The recipient cannot see who sent an anonymous letter, but the service can review sending records and act on abuse. Anonymous does not mean free of responsibility."],
    ["Device hints", "When on, the receiver may unlock free and unlimited during their first 30 days, then with 1 credit: phone model and type (Android/iPhone), WiFi or mobile data, opened from (browser/WhatsApp/Facebook/Instagram/Messenger/Threads/X/Reddit/TikTok/Snapchat/LinkedIn/Pinterest/YouTube/Discord/Telegram), sent time, battery, dark/light mode, writing time and erases, plus district, city, postcode, region, country, ISP, organisation."],
    ["Writing replay", "The recipient can watch the letter being created."],
    ["Your content", "Your writing stays yours. You allow us to store and display it as needed to run the service. Public letters can be read by anyone."],
    ["Moderation", "Reported letters may be reviewed and removed, and accounts may be limited or closed."],
    ["Age and safety", "Any behaviour that harms a child will not be tolerated. Report anything suspicious."],
    ["Changes", "The service is provided as-is and features may change. Important changes will be noted on this page."],
  ];
  return (
    <main style={narrow} className="legal-page legal-terms">
      <article className="legal-card" style={{ ...card, padding: "28px 24px" }}>
        <header className="legal-head">
          <h1 style={h1} className="legal-title">{L(lang, "শর্তাবলি", "Terms of use")}</h1>
          <p className="legal-intro" style={{ color: C.muted, lineHeight: 1.7, margin: "0 0 8px" }}>{L(lang, "দূরত্ব থাকুক, অনুভূতি নয়।", "Let distance remain, not feelings apart.")}</p>
        </header>
        <div className="legal-sections">
          {sections.map(([t, b], i) => (
            <section key={t} className="legal-section" data-index={i + 1} style={{ marginTop: 28 }}>
              <h2 className="legal-section-title" style={{ fontSize: 20, margin: "0 0 8px" }}>{t}</h2>
              <p className="legal-section-body" style={{ lineHeight: 1.75, margin: 0, overflowWrap: "anywhere" }}>{b}</p>
            </section>
          ))}
        </div>
      </article>
    </main>
  );
}
