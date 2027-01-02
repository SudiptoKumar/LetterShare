"use client";
import React from "react";
import { useLang } from "@/lib/i18n";
import { narrow, h1, card, C, L } from "@/components/screens/ui";

export default function PrivacyPage() {
  const { lang } = useLang();
  const sections: [string, string][] = lang === "bn" ? [
    ["বেনামী মানে কী", "বেনামী চিঠিতে প্রাপক আপনার নাম বা প্রোফাইল দেখতে পান না। তবে বেনামী মানে সম্পূর্ণ অজ্ঞাত নয়: নিরাপত্তা ও অপব্যবহার রোধের জন্য সার্ভিস প্রেরণের তথ্য (যেমন অ্যাকাউন্ট থাকলে তা, সময়, এবং অপব্যবহার প্রতিরোধের প্রযুক্তিগত তথ্য) সংরক্ষণ করতে পারে।"],
    ["এনক্রিপশন সম্পর্কে সততা", "Letter Share এন্ড-টু-এন্ড এনক্রিপ্টেড নয়। চিঠি সার্ভারে সংরক্ষিত থাকে যাতে প্রাপক তা পড়তে পারেন এবং রিপোর্ট করা বিষয়বস্তু পর্যালোচনা করা যায়। সংবেদনশীল ব্যক্তিগত তথ্য চিঠিতে না লেখার পরামর্শ দেওয়া হচ্ছে।"],
    ["ডিভাইস ইঙ্গিত", "চালু থাকলে প্রাপক অ্যাকাউন্ট খোলার প্রথম ৩০ দিন ফ্রি আনলিমিটেড, পরে ১ ক্রেডিটে ফোনের মডেল ও ধরন (Android/iPhone), WiFi বা মোবাইল ডেটা, কোথা থেকে খুলেছেন (ব্রাউজার/WhatsApp/Facebook/Instagram/Messenger/Threads/X/Reddit/TikTok/Snapchat/LinkedIn/Pinterest/YouTube/Discord/Telegram), পাঠানোর সময়, ব্যাটারি, ডার্ক/লাইট মোড, লিখতে কত সময় ও কতবার মুছেছেন, আর জেলা, শহর, পোস্টকোড, অঞ্চল, দেশ, ISP, সংস্থা জানতে পারবেন।"],
    ["লেখার রিপ্লে", "প্রাপক লেখাটি তৈরি হতে দেখতে পারবেন। মুছে ফেলা শব্দসহ টাইপিংয়ের ঘটনা রেকর্ড হয়। আপনি রিপ্লে বন্ধ করতে পারেন।"],
    ["আপনার নিয়ন্ত্রণ", "আপনি ডাকবাক্সের লিংক বন্ধ (pause) করতে, প্রেরককে ব্লক করতে, চিঠি রিপোর্ট ও মুছতে পারেন। ব্লক করা প্রেরকের নতুন চিঠি আপনার কাছে পৌঁছাবে না।"],
    ["শেয়ার করা লিংক", "শেয়ার লিংক যার কাছে থাকবে, তিনি সেই চিঠি পড়তে পারবেন। বেনামী চিঠির শেয়ার কার্ডে প্রেরকের পরিচয় থাকে না। লিংক শেয়ার করার আগে ভেবে নিন।"],
    ["শিশু নিরাপত্তা", "অপব্যবহার, হুমকি বা শিশুর প্রতি ক্ষতিকর আচরণ রিপোর্ট করুন। গুরুতর ক্ষেত্রে আমরা আইন প্রয়োগকারী সংস্থার সঙ্গে সহযোগিতা করতে পারি।"],
  ] : [
    ["What anonymous means", "With an anonymous letter, the recipient never sees your name or profile. Anonymous does not mean untraceable: for safety and abuse prevention, the service may keep sending records (such as your account if you were signed in, timestamps, and technical anti-abuse data)."],
    ["Honest note on encryption", "Letter Share is not end-to-end encrypted. Letters are stored on the server so the recipient can read them and reported content can be reviewed. Please do not put highly sensitive personal information in a letter."],
    ["Device hints", "When on, the receiver may unlock free and unlimited during their first 30 days, then with 1 credit: phone model and type (Android/iPhone), WiFi or mobile data, opened from (browser/WhatsApp/Facebook/Instagram/Messenger/Threads/X/Reddit/TikTok/Snapchat/LinkedIn/Pinterest/YouTube/Discord/Telegram), sent time, battery, dark/light mode, writing time and erases, plus district, city, postcode, region, country, ISP, organisation."],
    ["Writing replay", "The recipient can watch the letter being created. Typing events, including deleted words, are recorded. You can turn replay off."],
    ["Your controls", "You can pause your mailbox link, block a sender, and report or delete letters. New letters from a blocked sender will not reach you."],
    ["Share links", "Anyone who has a share link can read that letter. Story cards for anonymous letters never include the sender's identity. Think before sharing a link."],
    ["Child safety", "Report abuse, threats, or anything harmful to a child. In serious cases we may cooperate with law enforcement."],
  ];
  return (
    <main style={narrow} className="legal-page legal-privacy">
      <article className="legal-card" style={{ ...card, padding: "28px 24px" }}>
        <header className="legal-head">
          <h1 style={h1} className="legal-title">{L(lang, "গোপনীয়তা নীতি", "Privacy policy")}</h1>
          <p className="legal-intro" style={{ color: C.muted, lineHeight: 1.7, margin: "0 0 8px" }}>{L(lang, "সরল ভাষায়: প্রাপকের কাছে বেনামী, কিন্তু সার্ভিসের কাছে সম্পূর্ণ অজ্ঞাত নয়।", "In plain words: anonymous to the recipient, not untraceable to the service.")}</p>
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
