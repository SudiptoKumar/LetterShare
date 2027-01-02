import { postcardOg } from "@/lib/og";
export const dynamic = "force-dynamic";
// Route handler (not metadata file convention) so layout's versioned
// og:image URL wins and crawlers refetch after card redesigns.
export function GET() {
  return postcardOg({
    title: "কিছু কথা চিঠিতেই সুন্দর।",
    subtitle: "Letter Share",
    line: "দূরত্ব থাকুক, অনুভূতি নয়।",
    path: "lettershare.vercel.app",
  });
}
