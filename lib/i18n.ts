"use client";

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Lang = "bn" | "en";

type Entry = { bn: string; en: string };

/**
 * Single dictionary for the whole app. Keys are dot-namespaced by area:
 * nav / home / mailbox / compose / feed / people / messages / settings /
 * signin / share / privacy / common / footer.
 * Brand strings that intentionally stay bilingual live under `brand.*`.
 */
export const DICTIONARY: Record<string, Entry> = {
  // Brand
  "brand.name": { bn: "Letter Share", en: "Letter Share" },
  "brand.subtitle": { bn: "হৃদয়ের ডাকঘর", en: "হৃদয়ের ডাকঘর" },
  "brand.tagline": { bn: "কিছু কথা চিঠিতেই সুন্দর।", en: "Some words deserve a letter." },
  "brand.footerLine": { bn: "দূরত্ব থাকুক, অনুভূতি নয়।", en: "Let distance stay, not the feeling." },

  // Navigation
  "nav.home": { bn: "হোম", en: "Home" },
  "nav.mailbox": { bn: "ডাকবাক্স", en: "Mailbox" },
  "nav.feed": { bn: "চিঠির আসর", en: "Feed" },
  "nav.write": { bn: "চিঠি লিখুন", en: "Write" },
  "nav.compose": { bn: "চিঠি লিখুন", en: "Write a letter" },
  "nav.people": { bn: "মানুষ", en: "People" },
  "nav.messages": { bn: "বার্তা", en: "Messages" },
  "nav.stamps": { bn: "ডাকটিকিট", en: "Stamps" },
  "nav.settings": { bn: "সেটিংস", en: "Settings" },
  "nav.signin": { bn: "সাইন ইন", en: "Sign in" },
  "nav.signup": { bn: "অ্যাকাউন্ট খুলুন", en: "Create account" },
  "nav.signout": { bn: "সাইন আউট", en: "Sign out" },
  "nav.myMailbox": { bn: "আমার ডাকবাক্স", en: "My mailbox" },
  "nav.profile": { bn: "আমি", en: "Profile" },
  "nav.more": { bn: "আরও", en: "More" },
  "nav.menu": { bn: "মেনু", en: "Menu" },
  "nav.closeMenu": { bn: "মেনু বন্ধ করুন", en: "Close menu" },
  "nav.openMenu": { bn: "মেনু খুলুন", en: "Open menu" },
  "nav.skipToContent": { bn: "মূল অংশে যান", en: "Skip to content" },
  "nav.language": { bn: "ভাষা", en: "Language" },
  "nav.themeDark": { bn: "গাঢ় রূপ চালু করুন", en: "Switch to dark theme" },
  "nav.themeLight": { bn: "হালকা রূপ চালু করুন", en: "Switch to light theme" },
  "nav.privacy": { bn: "গোপনীয়তা", en: "Privacy" },
  "nav.terms": { bn: "শর্তাবলি", en: "Terms" },
  "nav.safety": { bn: "নিরাপত্তা", en: "Safety" },
  "nav.about": { bn: "আমাদের কথা", en: "About" },

  // Homepage
  "home.eyebrow": { bn: "শব্দে বাঁধা অনুভূতি", en: "Feelings, bound in words" },
  "home.headline": { bn: "কিছু কথা চিঠিতেই সুন্দর।", en: "Some words deserve a letter." },
  "home.support": {
    bn: "মনের কথা লিখুন, প্রিয় মানুষের কাছে পৌঁছে দিন।",
    en: "Write what is in your heart, and send it to someone dear.",
  },
  "home.envelopeHint": { bn: "চিঠি খুলতে স্পর্শ করুন", en: "Tap to open the letter" },
  "home.envelopeCloseHint": { bn: "চিঠি বন্ধ করতে আবার স্পর্শ করুন", en: "Tap again to close the letter" },
  "home.ctaWrite": { bn: "চিঠি লিখুন", en: "Write a letter" },
  "home.ctaMailbox": { bn: "আমার ডাকবাক্স", en: "My mailbox" },
  "home.sampleSubject": { bn: "প্রিয় তুমি,", en: "Dear you," },
  "home.sampleBody": {
    bn: "কিছু অনুভূতি কখনো মুখে বলা হয় না।\nতাই আজ এই চিঠি।",
    en: "Some feelings are never said out loud.\nSo today, this letter.",
  },
  "home.featuresTitle": { bn: "কেন চিঠি?", en: "Why a letter?" },
  "home.feature1Title": { bn: "মনের কথা", en: "Write freely" },
  "home.feature1Body": {
    bn: "নাম গোপন রেখে বা নিজের নামে, যেভাবে মন চায় সেভাবেই লিখুন।",
    en: "Write anonymously or in your own name, whichever your heart prefers.",
  },
  "home.feature2Title": { bn: "ডাকবাক্স", en: "Personal mailbox" },
  "home.feature2Body": {
    bn: "আপনার নিজের লিংক। প্রিয় মানুষেরা সেখানে চিঠি রেখে যাবে, শুধু আপনিই পড়বেন।",
    en: "Your own link. People leave letters there, and only you can read them.",
  },
  "home.feature3Title": { bn: "ভালোবাসা", en: "Meaningful connections" },
  "home.feature3Body": {
    bn: "উত্তর দিন নাম গোপন রেখেই, কিংবা সবার জন্য খোলা চিঠির আসরে লিখুন।",
    en: "Reply without revealing who you are, or write for everyone in the public feed.",
  },
  "home.howTitle": { bn: "কীভাবে কাজ করে", en: "How it works" },
  "home.step1Title": { bn: "লিখুন", en: "Write" },
  "home.step1Body": {
    bn: "একজন মানুষের ডাকবাক্সে, কিংবা সবার জন্য। অ্যাকাউন্ট ছাড়াও পাঠানো যায়।",
    en: "To one person's mailbox, or for everyone. No account needed to send.",
  },
  "home.step2Title": { bn: "সাজান", en: "Personalize" },
  "home.step2Body": {
    bn: "কাগজ বেছে নিন: আলপনা, শাপলা, বর্ষা, ঈদ কিংবা জন্মদিনের কাগজ।",
    en: "Choose your paper: Alpana, Shapla, Monsoon, Eid, or a birthday sheet.",
  },
  "home.step3Title": { bn: "পৌঁছে দিন", en: "Share" },
  "home.step3Body": {
    bn: "লিংক, স্টোরি কার্ড কিংবা সরাসরি শেয়ার, যেভাবে সুবিধা সেভাবেই পাঠান।",
    en: "Send it by link, story card, or direct share, whichever suits you.",
  },
  "home.templatesTitle": { bn: "চিঠির কাগজের সংগ্রহ", en: "The letter paper collection" },
  "home.templatesBody": {
    bn: "প্রতিটি কাগজ আসল চিঠির মতো। পছন্দের কাগজে চাপ দিলেই লেখা শুরু।",
    en: "Every sheet feels like a real letter. Tap a paper to start writing on it.",
  },
  "home.stampsTitle": { bn: "ডাকটিকিটের পাতা", en: "The stamp sheet" },
  "home.stampsBody": {
    bn: "১,৬৯৫টি আসল একক ডাকটিকিট। চিঠি পাঠানোর সময় পছন্দেরটি বেছে নিন, না বাছলে এলোমেলো একটি বসবে।",
    en: "1,695 real single stamps. Choose one when you send a letter, or a random one is added for you.",
  },
  "home.stampsAll": { bn: "সব ডাকটিকিট দেখুন", en: "See all stamps" },
  "home.templateSample": {
    bn: "প্রিয় তুমি,\nকিছু অনুভূতি কখনো মুখে বলা হয় না।",
    en: "Dear you,\nsome feelings are never said out loud.",
  },
  "home.privacyTitle": { bn: "গোপনীয়তা, সোজা কথায়", en: "Privacy, in plain words" },
  "home.privacyBody": {
    bn: "নাম গোপনে পাঠালে প্রাপক কখনো জানবেন না কে লিখেছেন। তবে সেবাটি অপব্যবহার ঠেকাতে প্রেরকের তথ্য নিজের কাছে রাখে, তাই এটি প্রাপকের কাছে গোপন, সেবার কাছে নয়। আমরা এন্ড-টু-এন্ড এনক্রিপশনের দাবি করি না।",
    en: "When you send anonymously, the recipient never learns who wrote it. The service itself keeps sender records to stop abuse, so it is anonymous to the recipient, not to the service. We do not claim end-to-end encryption.",
  },
  "home.privacyPoint1": {
    bn: "যেকোনো চিঠি রিপোর্ট করা যায়, প্রেরককে ব্লকও করা যায়।",
    en: "Any letter can be reported, and its sender can be blocked.",
  },
  "home.privacyPoint2": {
    bn: "ডাকবাক্সের লিংক যেকোনো সময় থামিয়ে রাখা যায়।",
    en: "Your mailbox link can be paused at any time.",
  },
  "home.privacyPoint3": {
    bn: "শেয়ার করা চিঠিতে প্রেরকের পরিচয় কখনো থাকে না।",
    en: "A shared letter never carries the sender's identity.",
  },
  "home.shareTitle": { bn: "চিঠি পৌঁছে দিন যেখানে খুশি", en: "Share a letter anywhere" },
  "home.shareBody": {
    bn: "WhatsApp, Facebook, X, Telegram কিংবা স্টোরির ছবি কার্ড। লিংক কপি করেও পাঠাতে পারবেন।",
    en: "WhatsApp, Facebook, X, Telegram, or a story image card. Copying the link works too.",
  },

  // Mailbox
  "mailbox.title": { bn: "আমার ডাকবাক্স", en: "My mailbox" },
  "mailbox.myLink": { bn: "আমার চিঠির লিংক", en: "My letter link" },
  "mailbox.copyLink": { bn: "লিংক কপি করুন", en: "Copy link" },
  "mailbox.copied": { bn: "কপি হয়েছে", en: "Copied" },
  "mailbox.shareLink": { bn: "লিংক শেয়ার করুন", en: "Share link" },
  "mailbox.inbox": { bn: "আসা চিঠি", en: "Inbox" },
  "mailbox.sent": { bn: "পাঠানো", en: "Sent" },
  "mailbox.drafts": { bn: "খসড়া", en: "Drafts" },
  "mailbox.unread": { bn: "না-পড়া", en: "Unread" },
  "mailbox.empty": {
    bn: "এখনো কোনো চিঠি আসেনি। আপনার লিংকটি শেয়ার করুন, চিঠি আসবেই।",
    en: "No letters yet. Share your link, and letters will find their way.",
  },
  "mailbox.emptySent": { bn: "এখনো কোনো চিঠি পাঠাননি।", en: "You have not sent any letters yet." },
  "mailbox.emptyDrafts": { bn: "কোনো খসড়া নেই।", en: "No drafts saved." },
  "mailbox.search": { bn: "চিঠি খুঁজুন", en: "Search letters" },
  "mailbox.today": { bn: "আজ", en: "Today" },
  "mailbox.yesterday": { bn: "গতকাল", en: "Yesterday" },
  "mailbox.anonymousSender": { bn: "নাম গোপন", en: "Anonymous" },
  "mailbox.pauseLink": { bn: "লিংক থামিয়ে রাখুন", en: "Pause my link" },
  "mailbox.resumeLink": { bn: "লিংক আবার চালু করুন", en: "Resume my link" },
  "mailbox.linkPaused": {
    bn: "আপনার লিংক এখন থামানো আছে। নতুন চিঠি আসবে না।",
    en: "Your link is paused. New letters will not arrive.",
  },
  "mailbox.writeTo": { bn: "চিঠি লিখুন", en: "Write a letter" },
  "mailbox.publicPageHint": {
    bn: "এই ডাকবাক্সে চিঠি রেখে যান। নাম গোপন রাখা যায়।",
    en: "Leave a letter in this mailbox. You may stay anonymous.",
  },
  "mailbox.pausedForVisitor": {
    bn: "এই ডাকবাক্স এখন চিঠি নিচ্ছে না। পরে আবার চেষ্টা করুন।",
    en: "This mailbox is not accepting letters right now. Please try again later.",
  },
  "mailbox.reply": { bn: "উত্তর দিন", en: "Reply" },
  "mailbox.report": { bn: "রিপোর্ট করুন", en: "Report" },
  "mailbox.block": { bn: "ব্লক করুন", en: "Block sender" },
  "mailbox.delete": { bn: "মুছে ফেলুন", en: "Delete" },
  "mailbox.replay": { bn: "লেখা দেখুন", en: "Watch it being written" },
  "mailbox.delivered": { bn: "চিঠি পৌঁছেছে", en: "Letter delivered" },
  "mailbox.receipt": { bn: "রসিদ নম্বর", en: "Receipt code" },

  // Compose
  "compose.title": { bn: "চিঠি লিখুন", en: "Write a letter" },
  "compose.recipient": { bn: "কার কাছে", en: "To" },
  "compose.recipientPlaceholder": { bn: "ব্যবহারকারীর নাম", en: "Username" },
  "compose.subject": { bn: "বিষয় (ঐচ্ছিক)", en: "Subject (optional)" },
  "compose.subjectPlaceholder": { bn: "যেমন: অনেক দিন পর", en: "For example: After a long time" },
  "compose.body": { bn: "চিঠি", en: "Your letter" },
  "compose.bodyPlaceholder": { bn: "প্রিয় তুমি,\n\nমনের কথাটা এখানে লিখুন…", en: "Dear you,\n\nWrite from your heart here…" },
  "compose.senderName": { bn: "আপনার নাম (ঐচ্ছিক)", en: "Your name (optional)" },
  "compose.anonymous": { bn: "নাম গোপন রাখুন", en: "Send anonymously" },
  "compose.anonymousHint": {
    bn: "প্রাপক জানবেন না কে লিখেছেন।",
    en: "The recipient will not know who wrote this.",
  },
  "compose.visibleHint": {
    bn: "আপনার প্রোফাইলের নাম চিঠির সঙ্গে যাবে।",
    en: "Your profile name will go with the letter.",
  },
  "compose.allowReply": { bn: "উত্তর দেওয়ার সুযোগ রাখুন", en: "Allow a reply" },
  "compose.replayNotice": {
    bn: "লেখার ধরন (মুছে ফেলা শব্দসহ) প্রাপক দেখতে পাবেন, যদি আপনি চালু রাখেন।",
    en: "If left on, the recipient can watch the letter being written, including deleted words.",
  },
  "compose.replayOn": { bn: "লেখা দেখার সুযোগ রাখুন", en: "Allow writing replay" },
  "compose.paper": { bn: "কাগজ বেছে নিন", en: "Choose your paper" },
  "compose.preview": { bn: "যেমন দেখাবে", en: "Preview" },
  "compose.writeTab": { bn: "লিখুন", en: "Write" },
  "compose.previewTab": { bn: "দেখুন", en: "Preview" },
  "compose.saveDraft": { bn: "খসড়া রাখুন", en: "Save draft" },
  "compose.draftSaved": { bn: "খসড়া রাখা হয়েছে", en: "Draft saved" },
  "compose.send": { bn: "চিঠি পাঠান", en: "Send letter" },
  "compose.publish": { bn: "সবার জন্য প্রকাশ করুন", en: "Publish for everyone" },
  "compose.sending": { bn: "পাঠানো হচ্ছে…", en: "Sending…" },
  "compose.sent": { bn: "চিঠি পৌঁছে গেছে।", en: "Your letter has been delivered." },
  "compose.sendFailed": {
    bn: "চিঠি পাঠানো যায়নি। আবার চেষ্টা করুন, লেখাটা হারায়নি।",
    en: "The letter could not be sent. Please try again, your writing is safe.",
  },
  "compose.charactersLeft": { bn: "অক্ষর বাকি", en: "characters left" },
  "compose.toMailbox": { bn: "একজনের ডাকবাক্সে", en: "To one person's mailbox" },
  "compose.toPublic": { bn: "সবার জন্য খোলা চিঠি", en: "A public letter for everyone" },
  "compose.category": { bn: "ধরন", en: "Category" },

  // Feed
  "feed.title": { bn: "চিঠির আসর", en: "The letter feed" },
  "feed.subtitle": {
    bn: "সবার জন্য লেখা খোলা চিঠি।",
    en: "Open letters, written for everyone.",
  },
  "feed.empty": { bn: "এখনো কোনো খোলা চিঠি নেই। প্রথমটি আপনিই লিখুন।", en: "No public letters yet. Write the first one." },
  "feed.comments": { bn: "মন্তব্য", en: "Comments" },
  "feed.commentPlaceholder": { bn: "কিছু লিখুন…", en: "Write something…" },
  "feed.commentSend": { bn: "পাঠান", en: "Post" },
  "feed.save": { bn: "রেখে দিন", en: "Save" },
  "feed.saved": { bn: "রাখা হয়েছে", en: "Saved" },
  "feed.react": { bn: "ভালোবাসা জানান", en: "Send love" },
  "feed.readMore": { bn: "পুরো চিঠি পড়ুন", en: "Read the full letter" },
  "feed.by": { bn: "লিখেছেন", en: "by" },

  // People
  "people.title": { bn: "মানুষ খুঁজুন", en: "Find people" },
  "people.searchPlaceholder": { bn: "নাম বা ব্যবহারকারীর নাম", en: "Name or username" },
  "people.search": { bn: "খুঁজুন", en: "Search" },
  "people.empty": { bn: "কাউকে পাওয়া যায়নি।", en: "No one found." },
  "people.writeLetter": { bn: "চিঠি লিখুন", en: "Write a letter" },
  "people.message": { bn: "বার্তা পাঠান", en: "Message" },
  "people.follow": { bn: "অনুসরণ করুন", en: "Follow" },
  "people.following": { bn: "অনুসরণ করছেন", en: "Following" },
  "people.profile": { bn: "প্রোফাইল", en: "Profile" },

  // Messages
  "messages.title": { bn: "বার্তা", en: "Messages" },
  "messages.empty": { bn: "এখনো কোনো কথোপকথন নেই।", en: "No conversations yet." },
  "messages.placeholder": { bn: "বার্তা লিখুন…", en: "Write a message…" },
  "messages.send": { bn: "পাঠান", en: "Send" },
  "messages.newMessage": { bn: "নতুন বার্তা", en: "New message" },

  // Settings
  "settings.title": { bn: "সেটিংস", en: "Settings" },
  "settings.profile": { bn: "প্রোফাইল", en: "Profile" },
  "settings.displayName": { bn: "দেখানোর নাম", en: "Display name" },
  "settings.username": { bn: "ব্যবহারকারীর নাম", en: "Username" },
  "settings.language": { bn: "ভাষা", en: "Language" },
  "settings.theme": { bn: "রূপ", en: "Theme" },
  "settings.themeLight": { bn: "হালকা", en: "Light" },
  "settings.themeDark": { bn: "গাঢ়", en: "Dark" },
  "settings.mailboxPrivacy": { bn: "ডাকবাক্সের গোপনীয়তা", en: "Mailbox privacy" },
  "settings.allowAnonymous": { bn: "নাম গোপন চিঠি নিন", en: "Accept anonymous letters" },
  "settings.filter": { bn: "খারাপ ভাষা ছাঁকনি", en: "Language filter" },
  "settings.filterHint": {
    bn: "বাংলা ও ইংরেজি আপত্তিকর শব্দ আটকে দেয়।",
    en: "Blocks offensive words in Bangla and English.",
  },
  "settings.blocked": { bn: "ব্লক করা তালিকা", en: "Blocked senders" },
  "settings.unblock": { bn: "ব্লক তুলুন", en: "Unblock" },
  "settings.exportData": { bn: "আমার চিঠি নামিয়ে নিন", en: "Export my letters" },
  "settings.deleteAccount": { bn: "অ্যাকাউন্ট মুছে ফেলুন", en: "Delete my account" },
  "settings.deleteAccountHint": {
    bn: "সব চিঠি ও তথ্য চিরদিনের জন্য মুছে যাবে।",
    en: "All letters and data will be deleted permanently.",
  },
  "settings.save": { bn: "রেখে দিন", en: "Save changes" },
  "settings.saved": { bn: "রাখা হয়েছে", en: "Saved" },

  // Sign in / registration
  "signin.title": { bn: "ফিরে আসায় স্বাগতম", en: "Welcome back" },
  "signin.subtitle": { bn: "আপনার ডাকবাক্স অপেক্ষা করছে।", en: "Your mailbox is waiting." },
  "signin.email": { bn: "ইমেইল", en: "Email" },
  "signin.password": { bn: "পাসওয়ার্ড", en: "Password" },
  "signin.submit": { bn: "সাইন ইন করুন", en: "Sign in" },
  "signin.forgot": { bn: "পাসওয়ার্ড ভুলে গেছেন?", en: "Forgot your password?" },
  "signin.noAccount": { bn: "অ্যাকাউন্ট নেই?", en: "New to Letter Share?" },
  "signin.createAccount": { bn: "অ্যাকাউন্ট খুলুন", en: "Create an account" },
  "signin.haveAccount": { bn: "আগেই অ্যাকাউন্ট আছে?", en: "Already have an account?" },
  "signin.signupTitle": { bn: "নিজের ডাকবাক্স খুলুন", en: "Open your own mailbox" },
  "signin.signupSubtitle": {
    bn: "একটি নাম বেছে নিন, আপনার লিংক তৈরি।",
    en: "Claim a username and your link is ready.",
  },
  "signin.name": { bn: "আপনার নাম", en: "Your name" },
  "signin.username": { bn: "ব্যবহারকারীর নাম", en: "Username" },
  "signin.usernameHint": {
    bn: "এটাই আপনার চিঠির লিংক হবে।",
    en: "This becomes your letter link.",
  },
  "signin.signupSubmit": { bn: "ডাকবাক্স খুলুন", en: "Open my mailbox" },
  "signin.error": {
    bn: "সাইন ইন করা যায়নি। ইমেইল ও পাসওয়ার্ড মিলিয়ে দেখুন।",
    en: "Sign in failed. Please check your email and password.",
  },
  "signin.resetTitle": { bn: "পাসওয়ার্ড নতুন করুন", en: "Reset your password" },
  "signin.resetSubmit": { bn: "রিসেট লিংক পাঠান", en: "Send reset link" },
  "signin.resetSent": {
    bn: "ইমেইল থাকলে রিসেট লিংক পাঠানো হয়েছে।",
    en: "If that email exists, a reset link has been sent.",
  },
  "signin.google": { bn: "Google দিয়ে চালিয়ে যান", en: "Continue with Google" },
  "signin.or": { bn: "অথবা", en: "or" },

  // Share
  "share.title": { bn: "শেয়ার করুন", en: "Share" },
  "share.shareLetter": { bn: "চিঠি শেয়ার করুন", en: "Share this letter" },
  "share.shareLink": { bn: "লিংক শেয়ার করুন", en: "Share link" },
  "share.native": { bn: "আরও উপায়ে শেয়ার", en: "More sharing options" },
  "share.whatsapp": { bn: "WhatsApp", en: "WhatsApp" },
  "share.facebook": { bn: "Facebook", en: "Facebook" },
  "share.x": { bn: "X", en: "X" },
  "share.telegram": { bn: "Telegram", en: "Telegram" },
  "share.messenger": { bn: "Messenger", en: "Messenger" },
  "share.email": { bn: "ইমেইল", en: "Email" },
  "share.copyLink": { bn: "লিংক কপি করুন", en: "Copy link" },
  "share.copied": { bn: "লিংক কপি হয়েছে", en: "Link copied" },
  "share.copyFailed": { bn: "কপি করা যায়নি। লিংকটি নিজে কপি করুন।", en: "Copy failed. Please copy the link manually." },
  "share.storyCard": { bn: "স্টোরি কার্ড নামান", en: "Download story card" },
  "share.storyCardHint": {
    bn: "Instagram, Facebook বা WhatsApp স্ট্যাটাসের জন্য ছবি।",
    en: "An image for Instagram, Facebook, or WhatsApp status.",
  },
  "share.linkCard": { bn: "লিংক কার্ড নামান", en: "Download link card" },
  "share.linkCardHint": {
    bn: "আপনার লিংক লেখা একটি কার্ড ছবি।",
    en: "A card image with your link written on it.",
  },
  "share.shareCard": { bn: "কার্ড শেয়ার করুন", en: "Share card image" },
  "share.privateNote": {
    bn: "শেয়ার করা অংশে প্রেরকের পরিচয় থাকে না।",
    en: "Nothing shared here reveals who sent the letter.",
  },
  "share.writeToMe": {
    bn: "আমাকে একটি চিঠি লিখুন",
    en: "Write me a letter",
  },
  "share.defaultText": {
    bn: "Letter Share-এ আমাকে একটি চিঠি লিখুন।",
    en: "Write me a letter on Letter Share.",
  },

  // Privacy / safety copy
  "privacy.title": { bn: "গোপনীয়তা", en: "Privacy" },
  "privacy.anonymousTitle": { bn: "নাম গোপন মানে কী", en: "What anonymous means" },
  "privacy.anonymousBody": {
    bn: "নাম গোপনে পাঠালে প্রাপক প্রেরকের নাম, প্রোফাইল বা যোগাযোগের তথ্য পাবেন না। তবে অপব্যবহার ঠেকাতে সেবাটি প্রেরকের রেকর্ড নিজের কাছে রাখে। অর্থাৎ গোপনীয়তা প্রাপকের কাছে, সেবার কাছে নয়।",
    en: "An anonymous letter never shows the recipient your name, profile, or contact details. To prevent abuse, the service keeps sender records itself. You are anonymous to the recipient, not to the service.",
  },
  "privacy.noE2e": {
    bn: "আমরা এন্ড-টু-এন্ড এনক্রিপশন দাবি করি না। চিঠি সার্ভারে সংরক্ষিত থাকে যাতে আপনার ডাকবাক্সে পৌঁছাতে পারে।",
    en: "We do not claim end-to-end encryption. Letters are stored on the server so they can reach your mailbox.",
  },
  "privacy.controlsTitle": { bn: "আপনার নিয়ন্ত্রণ", en: "Your controls" },
  "privacy.controlsBody": {
    bn: "লিংক থামানো, চিঠি মুছে ফেলা, রিপোর্ট করা, প্রেরক ব্লক করা এবং অ্যাকাউন্টসহ সব তথ্য মুছে ফেলার সুযোগ আপনার হাতে।",
    en: "You can pause your link, delete letters, report abuse, block senders, and delete your account with all its data.",
  },
  "privacy.reportTitle": { bn: "অপব্যবহার জানান", en: "Report abuse" },
  "privacy.reportBody": {
    bn: "হুমকি, হয়রানি বা শিশু নিরাপত্তা সংক্রান্ত কিছু দেখলে সঙ্গে সঙ্গে রিপোর্ট করুন।",
    en: "Report threats, harassment, or anything involving child safety right away.",
  },

  // Common
  "common.loading": { bn: "অপেক্ষা করুন…", en: "Loading…" },
  "common.error": { bn: "কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।", en: "Something went wrong. Please try again." },
  "common.retry": { bn: "আবার চেষ্টা করুন", en: "Try again" },
  "common.cancel": { bn: "বাতিল", en: "Cancel" },
  "common.confirm": { bn: "নিশ্চিত করুন", en: "Confirm" },
  "common.back": { bn: "ফিরে যান", en: "Back" },
  "common.close": { bn: "বন্ধ করুন", en: "Close" },
  "common.save": { bn: "রেখে দিন", en: "Save" },
  "common.edit": { bn: "বদলান", en: "Edit" },
  "common.delete": { bn: "মুছে ফেলুন", en: "Delete" },
  "common.optional": { bn: "ঐচ্ছিক", en: "Optional" },
  "common.required": { bn: "অবশ্যই লাগবে", en: "Required" },
  "common.notFound": { bn: "এই পাতাটি পাওয়া যায়নি।", en: "This page could not be found." },
  "common.openLetter": { bn: "চিঠি খুলুন", en: "Open the letter" },
  "common.closeLetter": { bn: "চিঠি বন্ধ করুন", en: "Close the letter" },
  "common.dearYou": { bn: "প্রিয় তুমি,", en: "Dear you," },
  "common.withLove": { bn: "ভালোবাসায়,", en: "With love," },
  "common.anonymous": { bn: "নাম গোপন", en: "Anonymous" },
  "common.you": { bn: "আপনি", en: "You" },

  // Footer
  "footer.line": { bn: "দূরত্ব থাকুক, অনুভূতি নয়।", en: "Let distance stay, not the feeling." },
  "footer.madeIn": { bn: "বাংলাদেশে তৈরি", en: "Made in Bangladesh" },
  "footer.rights": { bn: "Letter Share", en: "Letter Share" },
};

export function translate(lang: Lang, key: string): string {
  const entry = DICTIONARY[key];
  if (!entry) return key;
  return entry[lang] ?? entry.en ?? key;
}

type LangContextValue = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: string) => string;
};

const LangContext = createContext<LangContextValue | null>(null);

const STORAGE_KEY = "lettershare-lang";

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("bn");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "bn" || saved === "en") setLangState(saved);
    } catch {
      // Storage may be unavailable; Bangla default stands.
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === "bn" ? "bn" : "en";
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Non-fatal.
    }
  }, []);

  const value = useMemo<LangContextValue>(
    () => ({ lang, setLang, t: (key: string) => translate(lang, key) }),
    [lang, setLang],
  );

  return createElement(LangContext.Provider, { value }, children);
}

export function useLang(): LangContextValue {
  const ctx = useContext(LangContext);
  if (!ctx) {
    throw new Error("useLang must be used inside <LangProvider>");
  }
  return ctx;
}
