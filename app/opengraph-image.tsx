import { postcardOg, OG_SIZE } from "@/lib/og";
export const dynamic = "force-dynamic";
export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Letter Share · হৃদয়ের ডাকঘর";
export default function Image() {
  return postcardOg({
    title: "কিছু কথা চিঠিতেই সুন্দর।",
    subtitle: "Letter Share",
    line: "বেনামী চিঠি লিখুন",
    initial: "চ",
  });
}
