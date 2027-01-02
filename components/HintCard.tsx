"use client";

// Hint credits card for one received letter.
//
// Free credits at signup, more from rewarded ads, 1 credit reveals the
// coarse hints the sender allowed for this letter. No money, no purchase
// button, ever. If the sender turned hints off, this card explains that
// and no credit can be spent. Revealed hints are coarse only: broad
// device class, an optional browser-provided model label, network type, and
// coarse area. Never identity or exact place.
//
// Coordinator integration:
//   <HintCard letterId={letter.id} allowHints={letter.allowHints} />
// onWatchAd is the rewarded-ad SDK integration point: show the ad there;
// the credit itself is granted only by the provider's server-verified
// callback to POST /api/hints/earn, after which this card refetches.
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, History, Lock, MapPin, Play, Smartphone, Sparkles, Wifi } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { Stamp } from "./Stamp";
import { JuteThreadDivider, toBengaliNumerals } from "./Postcard";

interface HintValues {
  deviceClass: string | null;
  phonePlatform?: string | null; openedFrom?: string | null; sentAt?: string | null;
  batteryPercent?: number | null; batteryCharging?: boolean | null; screenMode?: string | null;
  writingSeconds?: number | null; erasedCount?: number | null;
  district?: string | null; postcode?: string | null;
  networkType: string | null;
  coarseArea: string | null;
  country?: string | null;
  region?: string | null;
  city?: string | null;
  isp?: string | null;
  org?: string | null;
  mobile?: boolean | null;
  proxy?: boolean | null;
  hosting?: boolean | null;
  deviceModel?: string | null;
}
interface LedgerEntry {
  id: string;
  delta: number;
  balanceAfter: number;
  kind: string;
  note: string;
  createdAt: string;
}
interface HintView {
  entitlement?: { freeUnlimited: boolean; accountCreatedAt: string | null; freeUntil: string | null };
  balance: number;
  history: LedgerEntry[];
  config: { freeCredits: number; adCredits: number; adsEnabled: boolean; hintCost: number };
  mode: "local" | "neon";
  testMode: boolean;
  adProviderConfigured: boolean;
  letter: {
    letterId: string;
    allowHints: boolean;
    alreadyRevealed: boolean;
    hints: HintValues | null;
    available: number;
  } | null;
}

const COUNTRY_NAMES: Record<string, { bn: string; en: string }> = {
  BD: { bn: "বাংলাদেশ", en: "Bangladesh" },
  IN: { bn: "ভারত", en: "India" },
  PK: { bn: "পাকিস্তান", en: "Pakistan" },
  NP: { bn: "নেপাল", en: "Nepal" },
  LK: { bn: "শ্রীলঙ্কা", en: "Sri Lanka" },
  AE: { bn: "সংযুক্ত আরব আমিরাত", en: "United Arab Emirates" },
  SA: { bn: "সৌদি আরব", en: "Saudi Arabia" },
  QA: { bn: "কাতার", en: "Qatar" },
  KW: { bn: "কুয়েত", en: "Kuwait" },
  OM: { bn: "ওমান", en: "Oman" },
  MY: { bn: "মালয়েশিয়া", en: "Malaysia" },
  SG: { bn: "সিঙ্গাপুর", en: "Singapore" },
  GB: { bn: "যুক্তরাজ্য", en: "United Kingdom" },
  US: { bn: "যুক্তরাষ্ট্র", en: "United States" },
  CA: { bn: "কানাডা", en: "Canada" },
  AU: { bn: "অস্ট্রেলিয়া", en: "Australia" },
};

export interface HintCardProps {
  letterId: string;
  /** From the redacted letter, when known. The API remains the authority. */
  allowHints?: boolean;
  /** Rewarded-ad SDK hook. Resolve after the ad finishes; the credit is
   *  granted server-side by the provider callback, then balance refetches. */
  onWatchAd?: () => Promise<void>;
}

export function HintCard({ letterId, allowHints, onWatchAd }: HintCardProps) {
  const { lang } = useLang();
  const L = (bn: string, en: string) => (lang === "bn" ? bn : en);

  const [view, setView] = useState<HintView | null>(null);
  const [loadError, setLoadError] = useState<"signin" | "error" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [working, setWorking] = useState<"use" | "earn" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<HintValues | null>(null);
  const [collapsed, setCollapsed] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/hints?letterId=${encodeURIComponent(letterId)}`, {
        credentials: "same-origin",
      });
      if (res.status === 401) { setLoadError("signin"); return; }
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as HintView;
      setView(data);
      setLoadError(null);
      if (data.letter?.alreadyRevealed && data.letter.hints) setRevealed(data.letter.hints);
    } catch {
      setLoadError("error");
    }
  }, [letterId]);

  useEffect(() => { void load(); }, [load]);

  const senderPrivate = view ? view.letter?.allowHints === false : allowHints === false;
  const balance = view?.balance ?? 0;
  const cost = view?.config.hintCost ?? 1;
  const freeUnlimited = view?.entitlement?.freeUnlimited === true;
  const freeUntilLabel = view?.entitlement?.freeUntil
    ? new Date(view.entitlement.freeUntil).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "long", year: "numeric" })
    : null;

  async function spendCredit() {
    setWorking("use");
    setNotice(null);
    try {
      const res = await fetch("/api/hints", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ letterId }),
      });
      const data = await res.json().catch(() => ({}));
      if (data.code === "sender_private") {
        setNotice(L("প্রেরক ইঙ্গিত বন্ধ রেখেছেন। কোনো ক্রেডিট খরচ হয়নি।",
          "The sender kept hints off for this letter. No credit was spent."));
      } else if (data.code === "unavailable") {
        setNotice(L("প্রেরক অনুমতি দিলেও এই চিঠির কোনো ইঙ্গিত রাখা নেই। কোনো ক্রেডিট খরচ হয়নি।",
          "The sender allowed hints, but none were captured for this letter. No credit was spent."));
      } else if (res.status === 402 || data.code === "insufficient_credits") {
        setNotice(L("এই চিঠির জন্য ১টি ক্রেডিট লাগবে। বিজ্ঞাপন দেখে ফ্রিতে আয় করুন।",
          "This letter needs 1 credit. Earn one free by watching a rewarded ad."));
      } else if (!res.ok) {
        setNotice(L("কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।", "Something went wrong. Please try again."));
      } else if (data.hints) {
        setRevealed(data.hints as HintValues);
      }
      setConfirming(false);
      await load();
    } catch {
      setNotice(L("নেটওয়ার্ক সমস্যা। আবার চেষ্টা করুন।", "Network problem. Please try again."));
    } finally {
      setWorking(null);
    }
  }

  async function earn() {
    if (!view) return;
    setWorking("earn");
    setNotice(null);
    try {
      if (view.testMode) {
        const res = await fetch("/api/hints/earn", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ test: true }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error ?? String(res.status));
        setNotice(L("টেস্ট ক্রেডিট যোগ হয়েছে। এটি শুধু লোকাল ডেমোর জন্য, আসল বিজ্ঞাপন দেখা হয়নি।",
          "Test credit added. This is local demo only; no real ad was watched."));
        await load();
      } else if (onWatchAd) {
        await onWatchAd();
        // The provider verifies completion on the server; give that
        // callback a moment, then show the fresh balance either way.
        await new Promise((r) => setTimeout(r, 1500));
        await load();
        setNotice(L("বিজ্ঞাপন যাচাই হলে ক্রেডিট যোগ হবে। ব্যালেন্স আবার দেখুন।",
          "Your credit appears once the ad is verified on the server. Check your balance."));
      }
    } catch {
      setNotice(L("ক্রেডিট যোগ করা যায়নি। আবার চেষ্টা করুন।", "The credit could not be added. Please try again."));
    } finally {
      setWorking(null);
    }
  }

  const deviceLabel = (v: string | null) =>
    v === "phone" ? L("ফোন", "Phone")
    : v === "tablet" ? L("ট্যাবলেট", "Tablet")
    : v === "computer" ? L("কম্পিউটার", "Computer")
    : null;
  const networkLabel = (v: string | null) =>
    v === "wifi" ? "Wi-Fi"
    : v === "mobile-data" ? L("মোবাইল ডেটা", "Mobile data")
    : v === "ethernet" ? L("তারযুক্ত নেট", "Wired network")
    : null;
  const areaLabel = (v: string | null) => {
    if (!v) return null;
    const country = COUNTRY_NAMES[v.toUpperCase()];
    return country ? (lang === "bn" ? country.bn : country.en) : v;
  };
  const kindLabel = (kind: string) =>
    kind === "signup" ? L("নতুন অ্যাকাউন্টের ফ্রি ক্রেডিট", "Free credits for your new account")
    : kind === "ad_reward" ? L("বিজ্ঞাপন দেখে আয়", "Earned from a rewarded ad")
    : kind === "ad_reward_test" ? L("টেস্ট ক্রেডিট (লোকাল ডেমো)", "Test credit (local demo)")
    : kind === "hint_spend" ? L("একটি চিঠির ইঙ্গিত", "Hint for one letter")
    : kind;

  const earnReady = !!view && view.config.adsEnabled && (view.testMode || !!onWatchAd);
  const earnUnavailableNote = !view ? null
    : !view.config.adsEnabled
      ? L("বিজ্ঞাপন দেখে আয় এখন বন্ধ আছে।", "Earning credits with ads is turned off right now.")
      : !view.testMode && !onWatchAd
        ? L("বিজ্ঞাপন এখনো যুক্ত হয়নি, তাই এখন ক্রেডিট আয় করা যাবে না। ক্রেডিট কেনার কোনো উপায় নেই।",
            "Rewarded ads are not connected yet, so credits cannot be earned right now. Credits cannot be bought.")
        : null;

  return (
    <section className="card stack stack-3 postcard-card hint-card" style={{ paddingTop: 28 }} aria-label={L("ইঙ্গিত ক্রেডিট", "Hint credits")}>
      <span className="hint-card-stamp" aria-hidden="true"><Stamp size={40} /></span>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <h2 className="row" style={{ gap: 8, alignItems: "center", margin: 0, fontSize: 18 }}>
          <Sparkles size={20} aria-hidden="true" />
          {L("কে পাঠালেন, একটু ইঙ্গিত?", "A small hint about the sender?")}
        </h2>
        <span className="row" style={{ gap: 8, alignItems: "center" }}>
          {view ? (
            <span className="badge row" style={{ gap: 6, alignItems: "center" }}>
              <Sparkles size={16} aria-hidden="true" />
              {freeUnlimited
                ? L("ফ্রি আনলিমিটেড", "Free unlimited")
                : <>{lang === "bn" ? toBengaliNumerals(balance) : balance}{" "}{L("ক্রেডিট", balance === 1 ? "credit" : "credits")}</>}
            </span>
          ) : null}
          <button
            type="button"
            className="hint-collapse-btn"
            aria-expanded={!collapsed}
            aria-label={collapsed ? L("ইঙ্গিত কার্ড খুলুন", "Expand hint card") : L("ইঙ্গিত কার্ড গুটিয়ে রাখুন", "Collapse hint card")}
            onClick={() => setCollapsed((v) => !v)}
          >
            {collapsed ? <ChevronDown size={20} aria-hidden="true" /> : <ChevronUp size={20} aria-hidden="true" />}
          </button>
        </span>
      </div>

      {collapsed ? (
        <p className="small muted" style={{ margin: 0 }}>
          {revealed
            ? L("ইঙ্গিত দেখা হয়েছে। আবার দেখতে কার্ডটি খুলুন, আর ক্রেডিট লাগবে না।",
                "Hints revealed. Expand to view again; it costs nothing.")
            : senderPrivate
              ? L("প্রেরক এই চিঠির ইঙ্গিত বন্ধ রেখেছেন।", "The sender turned hints off for this letter.")
              : L("কার্ডটি খুললে ইঙ্গিত দেখা যাবে।", "Expand to see hints.")}
        </p>
      ) : (
        <>

      {loadError === "signin" ? (
        <p className="small muted" style={{ margin: 0 }}>
          {L("ইঙ্গিত দেখতে সাইন ইন করুন। অ্যাকাউন্ট খোলার প্রথম ৩০ দিন সব ইঙ্গিত ফ্রি ও আনলিমিটেড।",
            "Sign in to see hints. Hints are free and unlimited for the first 30 days after account creation.")}{" "}
          <Link href="/signin">{L("সাইন ইন করুন", "Sign in")}</Link>
        </p>
      ) : loadError === "error" ? (
        <div className="stack stack-2">
          <p className="small muted" style={{ margin: 0 }}>
            {L("ইঙ্গিতের তথ্য আনা যায়নি।", "Hint details could not be loaded.")}
          </p>
          <button type="button" className="btn btn-outline btn-sm" style={{ minHeight: 44 }} onClick={() => void load()}>
            {L("আবার চেষ্টা করুন", "Try again")}
          </button>
        </div>
      ) : !view ? (
        <div className="stable-skeleton" role="status" aria-label={L("তথ্য প্রস্তুত হচ্ছে", "Preparing information")} style={{ height: 24, margin: 0 }} />
      ) : senderPrivate && !revealed ? (
        <div className="stack stack-2">
          <p className="small" style={{ margin: 0 }}>
            <Lock size={16} aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6 }} />
            {L("প্রেরক এই চিঠির ইঙ্গিত বন্ধ রেখেছেন, তাই কোনো ইঙ্গিত দেখা যাবে না। আপনার কোনো ক্রেডিটও খরচ হবে না।",
              "The sender turned hints off for this letter, so no hint can be shown. None of your credits will be spent.")}
          </p>
        </div>
      ) : revealed ? (
        <div className="stack stack-2 hint-result">
          {freeUnlimited && freeUntilLabel ? <p className="small" style={{ margin: 0 }}><strong>{L(`ফ্রি আনলিমিটেড ইঙ্গিত ${freeUntilLabel} পর্যন্ত।`, `Free unlimited hints until ${freeUntilLabel}.`)}</strong></p> : null}
          <HintRow icon={<Smartphone size={18} aria-hidden="true" />}
            label={L("ডিভাইস", "Device")}
            value={revealed.deviceModel || (revealed.phonePlatform === "iphone" ? "iPhone" : revealed.phonePlatform === "android" ? "Android" : deviceLabel(revealed.deviceClass))}
            missing={L("জানা নেই", "Not available")} />
          {!revealed.deviceModel && <p className="small muted" style={{ margin: 0 }}>{L("এই চিঠিতে ফোনের মডেল সংরক্ষিত নেই, তাই শুধু ফোনের ধরন দেখা যাচ্ছে। নতুন চিঠিতে মডেল ধরা হবে।", "No phone model was stored for this letter, so only the phone type is shown. New letters capture the model.")}</p>}
          {revealed.phonePlatform && <HintRow icon={<Smartphone size={18} aria-hidden="true" />}
            label={L("ফোন", "Phone")}
            value={revealed.phonePlatform === "iphone" ? "iPhone" : "Android"}
            missing={L("জানা নেই", "Not available")} />}
          {revealed.openedFrom && <HintRow icon={<Smartphone size={18} aria-hidden="true" />}
            label={L("খুলেছেন", "Opened from")}
            value={({ whatsapp: "WhatsApp", facebook: "Facebook", instagram: "Instagram", messenger: "Messenger", threads: "Threads", telegram: "Telegram", x: "X", reddit: "Reddit", tiktok: "TikTok", snapchat: "Snapchat", linkedin: "LinkedIn", pinterest: "Pinterest", youtube: "YouTube", discord: "Discord" } as Record<string, string>)[revealed.openedFrom] ?? L("ব্রাউজার", "Browser")}
            missing={L("জানা নেই", "Not available")} />}
          {revealed.sentAt && <HintRow icon={<History size={18} aria-hidden="true" />}
            label={L("পাঠানো", "Sent at")}
            value={new Date(revealed.sentAt).toLocaleString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
            missing={L("জানা নেই", "Not available")} />}
          {revealed.batteryPercent != null && <HintRow icon={<Smartphone size={18} aria-hidden="true" />}
            label={L("ব্যাটারি", "Battery")}
            value={L(`পাঠানোর সময় ${toBengaliNumerals(revealed.batteryPercent)}%${revealed.batteryCharging ? " (চার্জ হচ্ছে)" : ""}`, `Sent with ${revealed.batteryPercent}% battery${revealed.batteryCharging ? " (charging)" : ""}`)}
            missing={L("জানা নেই", "Not available")} />}
          {revealed.screenMode && <HintRow icon={<Smartphone size={18} aria-hidden="true" />}
            label={L("স্ক্রিন", "Screen")}
            value={revealed.screenMode === "dark" ? L("ডার্ক মোড", "Dark mode") : L("লাইট মোড", "Light mode")}
            missing={L("জানা নেই", "Not available")} />}
          {revealed.writingSeconds != null && <HintRow icon={<History size={18} aria-hidden="true" />}
            label={L("লেখা", "Writing")}
            value={L(`${toBengaliNumerals(Math.max(1, Math.round(revealed.writingSeconds / 60)))} মিনিট, ${toBengaliNumerals(revealed.erasedCount ?? 0)} বার মুছেছেন`, `Took ${Math.max(1, Math.round(revealed.writingSeconds / 60))} min, erased ${revealed.erasedCount ?? 0} times`)}
            missing={L("জানা নেই", "Not available")} />}
          <HintRow icon={<Wifi size={18} aria-hidden="true" />}
            label={L("নেটওয়ার্ক", "Network")}
            value={[networkLabel(revealed.networkType),
              revealed.mobile ? L("মোবাইল নেটওয়ার্ক", "Mobile network") : null,
              revealed.proxy ? L("প্রক্সি/VPN", "Proxy/VPN") : null,
              revealed.hosting ? L("হোস্টিং/ডেটা সেন্টার", "Hosting/data centre") : null,
            ].filter(Boolean).join(" · ") || null}
            missing={L("জানা নেই", "Not available")} />
          {revealed.isp && <HintRow icon={<Wifi size={18} aria-hidden="true" />}
            label="ISP"
            value={revealed.isp} missing={L("জানা নেই", "Not available")} />}
          {revealed.org && revealed.org !== revealed.isp && <HintRow icon={<Wifi size={18} aria-hidden="true" />}
            label={L("সংস্থা", "Organisation")}
            value={revealed.org} missing={L("জানা নেই", "Not available")} />}
          <HintRow icon={<MapPin size={18} aria-hidden="true" />}
            label={L("এলাকা", "Area")}
            value={[revealed.city, revealed.district, revealed.postcode, revealed.region, revealed.country || areaLabel(revealed.coarseArea)].filter(Boolean).join(", ") || null}
            missing={L("জানা নেই", "Not available")} />
          <p className="small muted" style={{ margin: 0 }}>
            {freeUnlimited ? L("ফ্রি আনলিমিটেড সময়ে সব নতুন চিঠির ইঙ্গিত দেখা যাবে।", "During your free unlimited period, hints for all new letters are included.") : L("এই চিঠি আবার দেখতে আর ক্রেডিট লাগবে না।", "Viewing this letter again costs nothing.")}
          </p>
        </div>
      ) : (
        <div className="stack stack-3">
          <p className="small muted" style={{ margin: 0 }}>
            {freeUnlimited
              ? L(`অ্যাকাউন্ট খোলার প্রথম ৩০ দিন ফ্রি আনলিমিটেড ইঙ্গিত${freeUntilLabel ? `, ${freeUntilLabel} পর্যন্ত` : ""}। ফোন, নেটওয়ার্ক, কোথা থেকে খুলেছেন, পাঠানোর সময়, ব্যাটারি, স্ক্রিন মোড, লেখার সময় ও মোছা, জেলা, শহর, পোস্টকোড, ISP জানা যাবে।`,
                  `Free unlimited hints for your first 30 days${freeUntilLabel ? `, until ${freeUntilLabel}` : ""}. See phone, network, opened-from, sent time, battery, screen mode, writing time and erases, district, city, postcode, ISP.`)
              : L(`প্রেরক ইঙ্গিতের অনুমতি দিয়েছেন। ${cost} ক্রেডিটে ফোন, নেটওয়ার্ক, কোথা থেকে খুলেছেন, পাঠানোর সময়, ব্যাটারি, স্ক্রিন মোড, লেখার সময় ও মোছা, জেলা, শহর, পোস্টকোড, ISP জানা যাবে।`,
                  `The sender allowed hints. For ${cost} credit you can see phone, network, opened-from, sent time, battery, screen mode, writing time and erases, district, city, postcode, ISP.`)}
          </p>
          {confirming ? (
            <div className="stack stack-2" role="group" aria-label={L("নিশ্চিত করুন", "Confirm")}>
              <p className="small" style={{ margin: 0 }}>
                {L(`এই চিঠির ইঙ্গিতের জন্য ${cost} ক্রেডিট খরচ হবে। পরে আবার দেখা ফ্রি।`,
                  `This will spend ${cost} credit for this letter's hints. Viewing again later is free.`)}
              </p>
              <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                <button type="button" className="btn btn-primary" style={{ minHeight: 44 }}
                  disabled={working !== null} onClick={() => void spendCredit()}>
                  {working === "use" ? L("অপেক্ষা করুন…", "Working…") : L("হ্যাঁ, ক্রেডিট ব্যবহার করুন", "Yes, use 1 credit")}
                </button>
                <button type="button" className="btn btn-outline" style={{ minHeight: 44 }}
                  disabled={working !== null} onClick={() => setConfirming(false)}>
                  {L("বাতিল", "Cancel")}
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="btn btn-primary" style={{ minHeight: 44, alignSelf: "flex-start" }}
              disabled={working !== null || (!freeUnlimited && balance < cost)}
              onClick={() => freeUnlimited ? void spendCredit() : setConfirming(true)}>
              <Sparkles size={18} aria-hidden="true" />
              {working === "use" ? L("অপেক্ষা করুন…", "Working…") : freeUnlimited ? L("ফ্রি ইঙ্গিত দেখুন", "Reveal hints free") : L(`${cost} ক্রেডিটে ইঙ্গিত দেখুন`, `Reveal hints for ${cost} credit`)}
            </button>
          )}
          {!freeUnlimited && balance < cost ? (
            <p className="small muted" style={{ margin: 0 }}>
              {L("আপনার ক্রেডিট শেষ। বিজ্ঞাপন দেখে ফ্রিতে আরও আয় করুন। ক্রেডিট কেনা যায় না।",
                "You are out of credits. Earn more free by watching a rewarded ad. Credits cannot be bought.")}
            </p>
          ) : null}
        </div>
      )}

      {freeUnlimited && notice ? <p className="alert" role="status" style={{ margin: 0 }}>{notice}</p> : null}
      {view && loadError === null && !freeUnlimited ? (
        <div className="stack stack-2">
          <div className="row" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <button type="button" className="btn btn-outline" style={{ minHeight: 44 }}
              disabled={!earnReady || working !== null} onClick={() => void earn()}>
              <Play size={18} aria-hidden="true" />
              {working === "earn"
                ? L("অপেক্ষা করুন…", "Working…")
                : view.testMode
                  ? L(`টেস্ট ক্রেডিট নিন (+${view.config.adCredits}, লোকাল ডেমো)`,
                      `Get test credit (+${view.config.adCredits}, local demo)`)
                  : L(`বিজ্ঞাপন দেখে ${view.config.adCredits} ক্রেডিট আয় করুন`,
                      `Watch an ad, earn ${view.config.adCredits} credit`)}
            </button>
            {view.testMode ? (
              <span className="badge">{L("লোকাল টেস্ট মোড", "Local test mode")}</span>
            ) : null}
          </div>
          {earnUnavailableNote ? (
            <p className="small muted" style={{ margin: 0 }}>{earnUnavailableNote}</p>
          ) : null}
          {notice ? (
            <p className="alert" role="status" style={{ margin: 0 }}>{notice}</p>
          ) : null}

          <JuteThreadDivider />
          <details className="hint-history">
            <summary className="small" style={{ cursor: "pointer", minHeight: 44, display: "flex", alignItems: "center", gap: 6 }}>
              <History size={16} aria-hidden="true" />
              {L("ইঙ্গিতের হিসাব", "Hint credit history")}
              <span className="muted">
                ({lang === "bn" ? toBengaliNumerals(view.history.length) : view.history.length})
              </span>
            </summary>
            {view.history.length === 0 ? (
              <p className="small muted" style={{ margin: "8px 0 0" }}>
                {L("এখনো কোনো হিসাব নেই। ফ্রি ক্রেডিট এলে এখানে দেখা যাবে।",
                    "Nothing here yet. Free credits will appear in this list.")}
              </p>
            ) : (
              <ul className="stack stack-2" style={{ listStyle: "none", margin: "8px 0 0", padding: 0 }}>
                {view.history.slice(0, 8).map((entry) => (
                  <li key={entry.id} className="row small" style={{ justifyContent: "space-between", gap: 12 }}>
                    <span>
                      {kindLabel(entry.kind)}{" "}
                      <span className="muted">
                        {new Date(entry.createdAt).toLocaleDateString(
                          lang === "bn" ? "bn-BD" : "en-GB",
                          { day: "numeric", month: "short", year: "numeric" },
                        )}
                      </span>
                    </span>
                    <span style={{ textAlign: "end" }}>
                      <span aria-label={`${entry.delta > 0 ? "+" : ""}${entry.delta}`}>
                        {lang === "bn"
                          ? toBengaliNumerals(entry.delta > 0 ? `+${entry.delta}` : entry.delta)
                          : entry.delta > 0 ? `+${entry.delta}` : entry.delta}
                      </span>
                      <span className="muted" style={{ display: "block", fontSize: 12 }}>
                        {L("ব্যালেন্স", "Balance")}{" "}
                        {lang === "bn" ? toBengaliNumerals(entry.balanceAfter) : entry.balanceAfter}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </details>
        </div>
      ) : null}
        </>
      )}
    </section>
  );
}

function HintRow({ icon, label, value, missing }: {
  icon: React.ReactNode; label: string; value: string | null; missing: string;
}) {
  return (
    <div className="row" style={{ justifyContent: "space-between", gap: 12, alignItems: "center" }}>
      <span className="row small muted" style={{ gap: 8, alignItems: "center" }}>
        {icon}
<span>{label}</span>
      </span>
      <span className={value ? undefined : "small muted"} style={{ textAlign: "right" }}>{value ?? missing}</span>
    </div>
  );
}

export default HintCard;
