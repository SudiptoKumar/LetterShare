import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const read=(p)=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const files=["app/page.tsx","app/feed/page.tsx","app/compose/page.tsx","app/mailbox/page.tsx","app/letters/[id]/page.tsx","components/HintCard.tsx","components/ReplayPlayer.tsx","components/AppShell.tsx","components/AuthShell.tsx","components/StampSheet.tsx"];
test("beautiful taglines stay; instruction subtext stays removed",()=>{
  const all=files.map(read).join("\n");
  for(const line of ["চিঠিটি যেভাবে লেখা হয়েছিল সেভাবেই দেখুন","ইঙ্গিত দেখা হয়েছে। আবার দেখতে কার্ডটি খুলুন, আর ক্রেডিট লাগবে না।","স্টোরি কার্ডে প্রেরকের পরিচয় থাকবে না।","ফ্রি আনলিমিটেড সময়ে সব নতুন চিঠির ইঙ্গিত দেখা যাবে।"])
    assert.doesNotMatch(all,new RegExp(line.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")));
  assert.doesNotMatch(all,/subText=|link-hint|unread-hero-sub|replay-player-sub/);
  assert.match(read("app/page.tsx"),/home\.eyebrow/);
  assert.match(read("app/page.tsx"),/home\.support/);
  assert.match(read("components/StampSheet.tsx"),/home\.stampsBody/);
  assert.match(read("components/AppShell.tsx"),/brand\.tagline/);
  assert.match(read("components/AppShell.tsx"),/brand\.footerLine/);
  assert.match(read("components/AuthShell.tsx"),/brand\.tagline/);
  assert.match(read("app/signin/page.tsx"),/signin\.subtitle/);
  assert.match(read("app/register/page.tsx"),/brand\.footerLine/);
  assert.match(read("app/privacy/page.tsx"),/ফোনের মডেল/); assert.match(read("app/terms/page.tsx"),/ফোনের মডেল/);
  assert.match(read("components/HintCard.tsx"),/ক্রেডিট খরচ হবে/);
});
